package orders

import (
	"context"
	"errors"
	"log/slog"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/payments"
	"nuzo/backend/internal/web"
)

// Refunder gives money back; see payments.Stripe.
type Refunder interface {
	CreateRefund(ctx context.Context, id, paymentIntent string, amountCents int) (payments.Refund, error)
	FindRefund(ctx context.Context, id, paymentIntent string) (*payments.Refund, error)
}

const (
	refundColumns = `id, amount_cents, status, error_code, note, staff_email, created_at`
	// callTimeout bounds a refund, which goes on even if the browser leaves.
	callTimeout = 45 * time.Second
	watchEvery  = 10 * time.Minute
)

var errPaymentsOff = &web.Error{Status: 503, Code: "not_configured", Message: "Stripe n’est pas configuré."}

// Refund records the request, then asks Stripe. Whatever fails in between, the row stays
// and its amount stays reserved, so the same money cannot be given back twice.
func (s Store) Refund(ctx context.Context, orderID string, in RefundInput, staffEmail string) (Refund, error) {
	if s.Payments == nil {
		return Refund{}, errPaymentsOff
	}
	in.Note = strings.TrimSpace(in.Note)
	fields := map[string]string{}
	if !web.IsUUID(in.ID) {
		fields["id"] = "Identifiant invalide."
	}
	if in.AmountCents <= 0 {
		fields["amountCents"] = "Indiquez un montant."
	}
	if len([]rune(in.Note)) > 500 {
		fields["note"] = "500 caractères au maximum."
	}
	if len(fields) > 0 {
		return Refund{}, web.Invalid(fields)
	}
	if err := s.requestRefund(ctx, orderID, in, staffEmail); err != nil {
		return Refund{}, err
	}
	return s.SendRefund(ctx, orderID, in.ID)
}

// requestRefund stores the refund under the order's lock. The same request again changes nothing.
func (s Store) requestRefund(ctx context.Context, orderID string, in RefundInput, staffEmail string) error {
	return pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		order, err := lock(ctx, tx, orderID)
		if err != nil {
			return err
		}
		var sameOrder, sameAmount bool
		err = tx.QueryRow(ctx, `SELECT order_id = $2, amount_cents = $3 FROM refunds WHERE id = $1`, in.ID, orderID, in.AmountCents).Scan(&sameOrder, &sameAmount)
		if err == nil {
			if !sameOrder || !sameAmount {
				return web.Conflict("Cet identifiant a déjà servi pour un autre remboursement.")
			}
			return nil
		}
		if !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if order.PaymentIntentID == nil {
			return web.Conflict("Le paiement de cette commande est inconnu : remboursez-la depuis Stripe.")
		}
		var reserved int
		var unanswered bool
		if err := tx.QueryRow(ctx, `SELECT coalesce(sum(amount_cents), 0)::int, coalesce(bool_or(status = 'requested'), false)
			FROM refunds WHERE order_id = $1 AND status <> 'failed'`, orderID).Scan(&reserved, &unanswered); err != nil {
			return err
		}
		// It may have gone through: a new one, even smaller than the rest, could pay twice.
		if unanswered {
			return web.Conflict("Un remboursement de cette commande est sans réponse de Stripe. Vérifiez-le d’abord.")
		}
		if in.AmountCents > order.TotalCents-reserved {
			return web.Invalid(map[string]string{"amountCents": "Le montant dépasse ce qui reste à rembourser."})
		}
		_, err = tx.Exec(ctx, `INSERT INTO refunds (id, order_id, amount_cents, note, staff_email) VALUES ($1, $2, $3, $4, $5)`,
			in.ID, orderID, in.AmountCents, in.Note, staffEmail)
		return err
	})
}

// load reads what is needed to talk to Stripe about a refund.
func (s Store) load(ctx context.Context, orderID, refundID string) (target, error) {
	t := target{orderID: orderID, id: refundID}
	if s.Payments == nil {
		return t, errPaymentsOff
	}
	err := s.Pool.QueryRow(ctx, `SELECT o.stripe_payment_intent_id, r.status, r.amount_cents FROM refunds r JOIN orders o ON o.id = r.order_id
		WHERE r.id = $1 AND r.order_id = $2`, refundID, orderID).Scan(&t.intent, &t.status, &t.amount)
	if errors.Is(err, pgx.ErrNoRows) {
		return t, web.NotFound("Ce remboursement n’existe pas.")
	}
	return t, err
}

type target struct {
	orderID, id, intent, status string
	amount                      int
}

// CheckRefund brings a refund up to date with Stripe. It never sends money.
func (s Store) CheckRefund(ctx context.Context, orderID, refundID string) (Refund, error) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), callTimeout)
	defer cancel()
	t, err := s.load(ctx, orderID, refundID)
	if err != nil {
		return Refund{}, err
	}
	if t.status != "failed" {
		found, err := s.Payments.FindRefund(ctx, t.id, t.intent)
		if err != nil {
			return Refund{}, unknownOutcome(t.id, err)
		}
		if found != nil {
			return s.recordRefund(ctx, t, *found)
		}
	}
	return s.getRefund(ctx, refundID)
}

// SendRefund asks Stripe for a stored refund, unless it already got there. Looking first
// matters: Stripe forgets idempotency keys after a while, not refunds.
func (s Store) SendRefund(ctx context.Context, orderID, refundID string) (Refund, error) {
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), callTimeout)
	defer cancel()
	t, err := s.load(ctx, orderID, refundID)
	if err != nil {
		return Refund{}, err
	}
	// Marks the row as being sent, which AbandonRefund respects.
	tag, err := s.Pool.Exec(ctx, `UPDATE refunds SET updated_at = now() WHERE id = $1 AND status = 'requested'`, refundID)
	if err != nil {
		return Refund{}, err
	}
	if tag.RowsAffected() == 0 {
		return s.CheckRefund(ctx, orderID, refundID)
	}
	outcome, err := s.askStripe(ctx, t)
	if err != nil {
		return Refund{}, unknownOutcome(t.id, err)
	}
	return s.recordRefund(ctx, t, outcome)
}

func (s Store) askStripe(ctx context.Context, t target) (payments.Refund, error) {
	found, err := s.Payments.FindRefund(ctx, t.id, t.intent)
	if err == nil && found != nil {
		return *found, nil
	}
	if err != nil {
		return payments.Refund{}, err
	}
	outcome, err := s.Payments.CreateRefund(ctx, t.id, t.intent, t.amount)
	var rejected *payments.RejectedError
	if errors.As(err, &rejected) {
		return payments.Refund{Status: "failed", ErrorCode: rejected.Code}, nil
	}
	return outcome, err
}

// AbandonRefund gives up a request that never reached Stripe and frees its amount. When
// Stripe cannot be asked, the caller must have checked its dashboard.
func (s Store) AbandonRefund(ctx context.Context, orderID, refundID string, checkedOnStripe bool) (Refund, error) {
	t, err := s.load(ctx, orderID, refundID)
	if err != nil {
		return Refund{}, err
	}
	found, err := s.Payments.FindRefund(ctx, t.id, t.intent)
	if err != nil && !checkedOnStripe {
		return Refund{}, unknownOutcome(t.id, err)
	}
	if err == nil && found != nil {
		return s.recordRefund(ctx, t, *found)
	}
	// Ten minutes is far beyond callTimeout: no request can still be on its way.
	tag, err := s.Pool.Exec(ctx, `UPDATE refunds SET status = 'failed', error_code = 'abandoned', updated_at = now()
		WHERE id = $1 AND status = 'requested' AND updated_at < now() - interval '10 minutes'`, refundID)
	if err != nil {
		return Refund{}, err
	}
	if tag.RowsAffected() == 0 {
		return Refund{}, web.Conflict("Seul un remboursement sans réponse depuis plus de 10 minutes peut être abandonné.")
	}
	return s.getRefund(ctx, refundID)
}

func unknownOutcome(refundID string, err error) error {
	slog.Error("refund outcome unknown", "refund", refundID, "error", err)
	return &web.Error{Status: 502, Code: "refund_unknown", Message: "Stripe n’a pas répondu. Vérifiez ce remboursement avant d’en refaire un."}
}

// WatchRefunds follows the refunds Stripe accepted but has not settled, until the context ends.
func (s Store) WatchRefunds(ctx context.Context) {
	if s.Payments == nil {
		return
	}
	ticker := time.NewTicker(watchEvery)
	defer ticker.Stop()
	for {
		if err := s.CheckProcessing(ctx); err != nil && ctx.Err() == nil {
			slog.Error("refunds not checked", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		}
	}
}

// CheckProcessing asks Stripe about each refund in progress; one failing does not stop the others.
func (s Store) CheckProcessing(ctx context.Context) error {
	pending, err := collect[struct {
		ID      string `db:"id"`
		OrderID string `db:"order_id"`
	}](ctx, s.Pool, `SELECT id, order_id FROM refunds WHERE status = 'processing' ORDER BY updated_at LIMIT 50`)
	if err != nil {
		return err
	}
	for _, refund := range pending {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		_, checkErr := s.CheckRefund(ctx, refund.OrderID, refund.ID)
		err = errors.Join(err, checkErr)
	}
	return err
}

// recordRefund stores Stripe's answer. A cancelled or returned order fully paid back
// becomes "refunded" by itself, once the money has really left.
func (s Store) recordRefund(ctx context.Context, t target, outcome payments.Refund) (Refund, error) {
	err := pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		order, err := lock(ctx, tx, t.orderID)
		if err != nil {
			return err
		}
		var staffEmail string
		if err := tx.QueryRow(ctx, `UPDATE refunds SET status = $2, stripe_refund_id = coalesce(nullif($3, ''), stripe_refund_id), error_code = $4, updated_at = now()
			WHERE id = $1 RETURNING staff_email`, t.id, outcome.Status, outcome.ID, outcome.ErrorCode).Scan(&staffEmail); err != nil {
			return err
		}
		given, err := refundedCents(ctx, tx, t.orderID)
		if err != nil || given < order.TotalCents || (order.Status != cancelled && order.Status != returned) {
			return err
		}
		return s.move(ctx, tx, order, StatusInput{From: order.Status, To: refunded}, staffEmail)
	})
	if err != nil {
		return Refund{}, err
	}
	s.Outbox.Wake()
	return s.getRefund(ctx, t.id)
}

// refundedCents counts what really went back to the customer.
func refundedCents(ctx context.Context, tx pgx.Tx, orderID string) (int, error) {
	var total int
	err := tx.QueryRow(ctx, `SELECT coalesce(sum(amount_cents), 0)::int FROM refunds WHERE order_id = $1 AND status = 'succeeded'`, orderID).Scan(&total)
	return total, err
}

func (s Store) getRefund(ctx context.Context, id string) (Refund, error) {
	refunds, err := collect[Refund](ctx, s.Pool, `SELECT `+refundColumns+` FROM refunds WHERE id = $1`, id)
	if err != nil {
		return Refund{}, err
	}
	return refunds[0], nil // refunds are never deleted
}

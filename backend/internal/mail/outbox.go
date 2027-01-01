// Package mail stores the shop's e-mails in an outbox and sends them.
package mail

import (
	"context"
	"errors"
	"log/slog"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/web"
)

const (
	maxAttempts = 3
	// pollEvery also picks up the e-mails queued by the storefront.
	pollEvery = time.Minute
)

type Message struct {
	// ID, when set, keeps a retry from sending the e-mail twice.
	ID                string
	To, Subject, Body string
	// ReplyTo is set by the outbox when the e-mail leaves.
	ReplyTo string
}

type Sender interface {
	Send(ctx context.Context, message Message) error
}

// Outbox sends stored e-mails. With a nil Sender they wait, visible in the back office.
type Outbox struct {
	Pool   *pgxpool.Pool
	Sender Sender
	wake   chan struct{}
}

func NewOutbox(pool *pgxpool.Pool, sender Sender) *Outbox {
	return &Outbox{Pool: pool, Sender: sender, wake: make(chan struct{}, 1)}
}

type Email struct {
	ID        string     `json:"id" db:"id"`
	Kind      string     `json:"kind" db:"kind"`
	OrderID   *string    `json:"orderId" db:"order_id"`
	ToAddress string     `json:"toAddress" db:"to_address"`
	Subject   string     `json:"subject" db:"subject"`
	Body      string     `json:"body" db:"body"`
	Status    string     `json:"status" db:"status"`
	Attempts  int        `json:"attempts" db:"attempts"`
	LastError *string    `json:"lastError" db:"last_error"`
	SentAt    *time.Time `json:"sentAt" db:"sent_at"`
	CreatedAt time.Time  `json:"createdAt" db:"created_at"`
}

const columns = `id, kind::text AS kind, order_id, to_address, subject, body, status::text AS status, attempts, last_error, sent_at, created_at`

type execer interface {
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

// QueueStatus stores an order update in the caller's transaction; call Wake once committed.
func QueueStatus(ctx context.Context, db execer, orderID string, message Message) error {
	return Queue(ctx, db, "order_status", &orderID, message)
}

// Queue stores an e-mail in the caller's transaction; call Wake once committed. The order, if any, is only a link.
func Queue(ctx context.Context, db execer, kind string, orderID *string, message Message) error {
	_, err := db.Exec(ctx, `INSERT INTO emails (kind, order_id, to_address, subject, body) VALUES ($1, $2, $3, $4, $5)`,
		kind, orderID, message.To, message.Subject, message.Body)
	return err
}

type rowQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

// ShopAddress is the mailbox the shop reads, chosen in its settings: customers' answers go there.
func ShopAddress(ctx context.Context, db rowQuerier) (string, error) {
	var address string
	err := db.QueryRow(ctx, `SELECT contact_email FROM shop_settings`).Scan(&address)
	return address, err
}

// Wake asks the worker to send now; it never blocks.
func (o *Outbox) Wake() {
	select {
	case o.wake <- struct{}{}:
	default:
	}
}

// Run sends waiting e-mails until the context ends.
func (o *Outbox) Run(ctx context.Context) {
	if o.Sender == nil {
		slog.Warn("e-mail is not configured: set RESEND_API_KEY and EMAIL_FROM; e-mails wait in the outbox")
		return
	}
	ticker := time.NewTicker(pollEvery)
	defer ticker.Stop()
	for {
		if err := o.DeliverPending(ctx); err != nil && ctx.Err() == nil {
			slog.Error("outbox not processed", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
		case <-o.wake:
		}
	}
}

// stuck rows belong to a sender that died half-way.
const stuck = `(status = 'sending' AND claimed_at < now() - interval '10 minutes')`

// DeliverPending sends what is waiting, oldest first and one at a time, so that nothing is
// held while another e-mail is slow. Failures wait 5, then 10 minutes, then need a manual resend.
func (o *Outbox) DeliverPending(ctx context.Context) error {
	for ctx.Err() == nil {
		email, err := o.claim(ctx, `created_at > now() - interval '2 days' AND attempts < $1 AND (`+stuck+`
			OR (status = 'pending' AND (claimed_at IS NULL OR claimed_at < now() - make_interval(mins => 5 * attempts))))`, maxAttempts)
		if err != nil || email == nil {
			return err
		}
		if _, err := o.deliver(ctx, *email); err != nil {
			return err
		}
	}
	return ctx.Err()
}

// claim takes the oldest matching row, or nil; concurrent senders never get the same one.
func (o *Outbox) claim(ctx context.Context, where string, arg any) (*Email, error) {
	rows, err := o.Pool.Query(ctx, `
		UPDATE emails SET status = 'sending', claimed_at = now(), attempts = attempts + 1
		WHERE id = (SELECT id FROM emails WHERE `+where+` ORDER BY created_at, id LIMIT 1 FOR UPDATE SKIP LOCKED)
		RETURNING `+columns, arg)
	if err != nil {
		return nil, err
	}
	email, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Email])
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &email, err
}

// deliver sends one claimed e-mail and says whether it left; the error is the database's.
func (o *Outbox) deliver(ctx context.Context, email Email) (bool, error) {
	replyTo, sendErr := ShopAddress(ctx, o.Pool)
	if sendErr == nil {
		sendErr = o.Sender.Send(ctx, Message{ID: email.ID, To: email.ToAddress, ReplyTo: replyTo, Subject: email.Subject, Body: email.Body})
	}
	// Recorded even while the server stops, or the e-mail would be sent again.
	ctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	if errors.Is(sendErr, context.Canceled) {
		// The server is stopping, nothing left: this was not an attempt.
		_, err := o.Pool.Exec(ctx, `UPDATE emails SET status = 'pending', attempts = attempts - 1, claimed_at = NULL WHERE id = $1`, email.ID)
		return false, err
	}
	if sendErr != nil {
		code := errorCode(sendErr)
		slog.Error("e-mail not sent", "id", email.ID, "kind", email.Kind, "code", code)
		_, err := o.Pool.Exec(ctx, `UPDATE emails SET status = CASE WHEN attempts >= $2 THEN 'failed' ELSE 'pending' END::email_status, last_error = $3 WHERE id = $1`,
			email.ID, maxAttempts, code)
		return false, err
	}
	_, err := o.Pool.Exec(ctx, `UPDATE emails SET status = 'sent', sent_at = now(), last_error = NULL WHERE id = $1`, email.ID)
	return true, err
}

// SupportReply e-mails quote what a customer wrote: they are only for those who may read messages.
const SupportReply = "support_reply"

// Resend sends one e-mail now, whatever its age, unless it already left. Answers to customers
// count as missing without replies.
func (o *Outbox) Resend(ctx context.Context, id string, replies bool) error {
	if o.Sender == nil {
		return &web.Error{Status: 503, Code: "not_configured", Message: "L’envoi d’e-mails n’est pas configuré."}
	}
	readable := `true`
	if !replies {
		readable = `kind <> '` + SupportReply + `'`
	}
	email, err := o.claim(ctx, `id = $1 AND `+readable+` AND (status IN ('pending', 'failed') OR `+stuck+`)`, id)
	if err != nil {
		return err
	}
	if email == nil {
		return web.Conflict("Cet e-mail est introuvable, déjà parti ou en cours d’envoi.")
	}
	sent, err := o.deliver(ctx, *email)
	if err != nil {
		return err
	}
	if !sent {
		return &web.Error{Status: 502, Code: "not_sent", Message: "L’envoi a échoué. Vérifiez la configuration de Resend."}
	}
	return nil
}

// List leaves out the answers to customers, unless replies.
func (o *Outbox) List(ctx context.Context, page web.Page, replies bool) (web.List[Email], error) {
	list := web.List[Email]{}
	if err := o.Pool.QueryRow(ctx, `SELECT count(*) FROM emails WHERE $1 OR kind <> $2`, replies, SupportReply).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := o.Pool.Query(ctx, `SELECT `+columns+` FROM emails WHERE $3 OR kind <> $4 ORDER BY created_at DESC, id LIMIT $1 OFFSET $2`, page.Limit, page.Offset, replies, SupportReply)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Email])
	return list, err
}

// errorCode never holds the server's message, which may quote the address.
func errorCode(err error) string {
	var coded interface{ MailCode() string }
	if errors.As(err, &coded) {
		return coded.MailCode()
	}
	if errors.Is(err, context.DeadlineExceeded) || errors.Is(err, context.Canceled) {
		return "timeout"
	}
	return "unknown"
}

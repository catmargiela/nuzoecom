package orders

import (
	"context"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/web"
)

// ChangeStatus moves an order, with everything that follows from it, and tells the customer.
func (s Store) ChangeStatus(ctx context.Context, id string, in StatusInput, staffEmail string) error {
	in.Note, in.Carrier, in.TrackingNumber = strings.TrimSpace(in.Note), strings.TrimSpace(in.Carrier), strings.TrimSpace(in.TrackingNumber)
	fields := map[string]string{}
	for name, limit := range map[string]struct {
		value string
		max   int
	}{"note": {in.Note, 500}, "carrier": {in.Carrier, 60}, "trackingNumber": {in.TrackingNumber, 100}} {
		if len([]rune(limit.value)) > limit.max {
			fields[name] = "Texte trop long."
		}
	}
	if !slices.Contains(next[in.From], in.To) {
		fields["to"] = "Ce changement de statut n’est pas possible."
	}
	if in.To == shipped && in.TrackingNumber == "" {
		fields["trackingNumber"] = "Indiquez le numéro de suivi."
	}
	if len(fields) > 0 {
		return web.Invalid(fields)
	}
	err := pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		order, err := lock(ctx, tx, id)
		if err != nil {
			return err
		}
		if order.Status != in.From {
			return web.Conflict("La commande a changé entre-temps. Rechargez la page.")
		}
		if in.To == refunded && !in.ConfirmRefunded {
			given, err := refundedCents(ctx, tx, id)
			if err != nil {
				return err
			}
			if given < order.TotalCents {
				return web.Invalid(map[string]string{"to": "La commande n’est pas entièrement remboursée. Remboursez d’abord, ou confirmez que le client a reçu ce qui lui est dû."})
			}
		}
		return s.move(ctx, tx, order, in, staffEmail)
	})
	if err == nil {
		s.Outbox.Wake()
	}
	return err
}

// move applies a change to an order already locked by the transaction. When it is cancelled
// or returned, units go back to tracked stock and earned points are taken back; a
// free-shipping reward is given back on cancellation. The unique indexes of the ledger
// keep points from moving twice.
func (s Store) move(ctx context.Context, tx pgx.Tx, order Order, in StatusInput, staffEmail string) error {
	if _, err := tx.Exec(ctx, `
		UPDATE orders SET status = $2::text::order_status, carrier = coalesce(nullif($3, ''), carrier),
			tracking_number = coalesce(nullif($4, ''), tracking_number), updated_at = now()
		WHERE id = $1`, order.ID, in.To, in.Carrier, in.TrackingNumber); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `INSERT INTO order_events (order_id, status, note, staff_email) VALUES ($1, $2::text::order_status, nullif($3, ''), $4)`,
		order.ID, in.To, in.Note, staffEmail); err != nil {
		return err
	}
	if in.To == cancelled || in.To == returned {
		if err := restock(ctx, tx, order.ID, in.To == cancelled); err != nil {
			return err
		}
	}
	message, worthIt := statusMessage(order, in, s.SiteURL)
	if !worthIt {
		return nil
	}
	return mail.QueueStatus(ctx, tx, order.ID, message)
}

func restock(ctx context.Context, tx pgx.Tx, orderID string, givesRewardBack bool) error {
	// The storefront still takes sales off product_settings: units go back to the same place.
	// Both must move to product_variants together, when the checkout is ported.
	if _, err := tx.Exec(ctx, `
		UPDATE product_settings p SET stock = p.stock + sold.units, updated_at = now()
		FROM (SELECT product_slug, sum(quantity)::int AS units FROM order_items WHERE order_id = $1 GROUP BY product_slug) sold
		WHERE p.slug = sold.product_slug AND p.stock IS NOT NULL`, orderID); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `
		INSERT INTO loyalty_entries (account_email, points, reason, order_id)
		SELECT account_email, -points, CASE reason WHEN 'order' THEN 'order_reversed' ELSE 'reward_refunded' END::loyalty_reason, order_id
		FROM loyalty_entries WHERE order_id = $1 AND (reason = 'order' OR ($2 AND reason = 'reward_used'))
		ON CONFLICT DO NOTHING`, orderID, givesRewardBack)
	return err
}

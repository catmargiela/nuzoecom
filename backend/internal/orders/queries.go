package orders

import (
	"context"
	"errors"
	"regexp"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/web"
)

type Store struct {
	Pool   *pgxpool.Pool
	Outbox *mail.Outbox
	// Payments is nil when Stripe is not configured.
	Payments Refunder
	// SiteURL is the storefront's origin, for links in e-mails; may be empty.
	SiteURL string
}

type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

var errNotFound = web.NotFound("Cette commande n’existe pas.")

const orderColumns = `id, number, status::text AS status, account_email, email, customer_name, phone, shipping_line1, shipping_line2,
	shipping_postal_code, shipping_city, shipping_country, subtotal_cents, shipping_cents, discount_code, discount_cents, total_cents, currency, carrier,
	tracking_number, admin_note, stripe_payment_intent_id, created_at, updated_at`

func collect[T any](ctx context.Context, db querier, sql string, args ...any) ([]T, error) {
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[T])
}

// At most nine digits: stays inside Postgres' integer range.
var numberPattern = regexp.MustCompile(`^(?:(?i:n°)\s*|#)?(\d{1,9})$`)

type Filter struct {
	Statuses []Status
	Search   string
}

func (f Filter) where() (string, []any) {
	number := 0
	if match := numberPattern.FindStringSubmatch(strings.TrimSpace(f.Search)); match != nil {
		number, _ = strconv.Atoi(match[1]) // digits only, checked above
	}
	return ` WHERE (cardinality($1::text[]) = 0 OR o.status::text = ANY($1))
		AND ($2 = '%%' OR ($3 > 0 AND o.number = $3) OR ($3 = 0 AND (o.email ILIKE $2 OR o.customer_name ILIKE $2)))`,
		[]any{append([]string{}, f.Statuses...), web.LikePattern(f.Search), number}
}

func (s Store) List(ctx context.Context, filter Filter, page web.Page) (web.List[Row], error) {
	where, args := filter.where()
	list := web.List[Row]{}
	if err := s.Pool.QueryRow(ctx, `SELECT count(*) FROM orders o`+where, args...).Scan(&list.Total); err != nil {
		return list, err
	}
	var err error
	list.Items, err = collect[Row](ctx, s.Pool, `
		SELECT o.id, o.number, o.status::text AS status, o.customer_name, o.email, o.total_cents, o.created_at,
		       coalesce((SELECT sum(quantity) FROM order_items i WHERE i.order_id = o.id), 0)::int AS item_count,
		       coalesce((SELECT sum(amount_cents) FROM refunds r WHERE r.order_id = o.id AND r.status IN ('processing', 'succeeded')), 0)::int AS refunded_cents
		FROM orders o`+where+` ORDER BY o.created_at DESC, o.id LIMIT $4 OFFSET $5`, append(args, page.Limit, page.Offset)...)
	return list, err
}

func (s Store) Get(ctx context.Context, id string) (Order, error) {
	orders, err := collect[Order](ctx, s.Pool, `SELECT `+orderColumns+` FROM orders WHERE id = $1`, id)
	if err != nil {
		return Order{}, err
	}
	if len(orders) == 0 {
		return Order{}, errNotFound
	}
	order := orders[0]
	if order.Items, err = collect[Item](ctx, s.Pool, `
		SELECT i.id, i.product_slug, i.color_id, i.name, i.unit_cents, i.quantity,
		       coalesce((SELECT m.url FROM product_media m JOIN products p ON p.id = m.product_id WHERE p.handle = i.product_slug ORDER BY m.position LIMIT 1), '') AS image_url
		FROM order_items i WHERE i.order_id = $1 ORDER BY i.name, i.id`, id); err != nil {
		return Order{}, err
	}
	if order.Events, err = collect[Event](ctx, s.Pool, `SELECT id, status::text AS status, note, staff_email, created_at FROM order_events WHERE order_id = $1 ORDER BY created_at, id`, id); err != nil {
		return Order{}, err
	}
	if order.Refunds, err = collect[Refund](ctx, s.Pool, `SELECT `+refundColumns+` FROM refunds WHERE order_id = $1 ORDER BY created_at, id`, id); err != nil {
		return Order{}, err
	}
	order.NextStatuses = append([]Status{}, next[order.Status]...)
	order.RefundableCents = order.TotalCents
	for _, refund := range order.Refunds {
		if refund.Status != "failed" {
			order.RefundableCents -= refund.AmountCents
		}
	}
	return order, nil
}

// SaveNote replaces the shop's private note.
func (s Store) SaveNote(ctx context.Context, id, note string) error {
	if note = strings.TrimSpace(note); len([]rune(note)) > 2000 {
		return web.Invalid(map[string]string{"note": "2000 caractères au maximum."})
	}
	tag, err := s.Pool.Exec(ctx, `UPDATE orders SET admin_note = nullif($2, ''), updated_at = now() WHERE id = $1`, id, note)
	if err == nil && tag.RowsAffected() == 0 {
		return errNotFound
	}
	return err
}

func (s Store) FailedCheckouts(ctx context.Context, page web.Page) (web.List[FailedCheckout], error) {
	list := web.List[FailedCheckout]{}
	if err := s.Pool.QueryRow(ctx, `SELECT count(*) FROM failed_checkouts`).Scan(&list.Total); err != nil {
		return list, err
	}
	var err error
	list.Items, err = collect[FailedCheckout](ctx, s.Pool, `SELECT stripe_session_id, reason, created_at FROM failed_checkouts
		ORDER BY created_at DESC, stripe_session_id LIMIT $1 OFFSET $2`, page.Limit, page.Offset)
	return list, err
}

// lock returns the order, held until the transaction ends.
func lock(ctx context.Context, tx pgx.Tx, id string) (Order, error) {
	rows, err := tx.Query(ctx, `SELECT `+orderColumns+` FROM orders WHERE id = $1 FOR UPDATE`, id)
	if err != nil {
		return Order{}, err
	}
	order, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Order])
	if errors.Is(err, pgx.ErrNoRows) {
		return Order{}, errNotFound
	}
	return order, err
}

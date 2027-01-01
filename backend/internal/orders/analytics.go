package orders

import "context"

// Analytics is the report of the last days, today included, in Paris time.
type Analytics struct {
	Days           []Day `json:"days"`
	PreviousCents  int   `json:"previousCents"`
	PreviousOrders int   `json:"previousOrders"`
	// FirstOrders come from customers who had never ordered; the others are ReturningOrders.
	FirstOrders     int          `json:"firstOrders"`
	ReturningOrders int          `json:"returningOrders"`
	RefundedCents   int          `json:"refundedCents"`
	Products        []TopProduct `json:"products"`
}

// TopProduct leaves out cancelled and refunded orders; its sales are before discounts and partial refunds.
type TopProduct struct {
	ProductID  *string `json:"productId" db:"product_id"`
	Name       string  `json:"name" db:"name"`
	ImageURL   string  `json:"imageUrl" db:"image_url"`
	Quantity   int     `json:"quantity" db:"quantity"`
	SalesCents int     `json:"salesCents" db:"sales_cents"`
}

const topProducts = 10

func (s Store) Analytics(ctx context.Context, days int) (Analytics, error) {
	last, err := s.period(ctx, days)
	out := Analytics{Days: last.days, PreviousCents: last.previousCents, PreviousOrders: last.previousOrders}
	if err != nil {
		return out, err
	}
	const since = `((now() AT TIME ZONE 'Europe/Paris')::date - ($1::int - 1))`
	if err := s.Pool.QueryRow(ctx, `
		WITH ranked AS (
			SELECT created_at, row_number() OVER (PARTITION BY coalesce(account_email, lower(email)) ORDER BY created_at, id) AS rank FROM orders o WHERE `+Sold+`
		)
		SELECT count(*) FILTER (WHERE rank = 1), count(*) FILTER (WHERE rank > 1),
		       (SELECT coalesce(sum(amount_cents), 0)::int FROM refunds WHERE status = 'succeeded' AND (created_at AT TIME ZONE 'Europe/Paris')::date >= `+since+`)
		FROM ranked WHERE (created_at AT TIME ZONE 'Europe/Paris')::date >= `+since, days).
		Scan(&out.FirstOrders, &out.ReturningOrders, &out.RefundedCents); err != nil {
		return out, err
	}
	out.Products, err = collect[TopProduct](ctx, s.Pool, `
		SELECT p.id AS product_id, coalesce(p.title, sold.name) AS name, sold.quantity, sold.sales_cents,
		       coalesce((SELECT m.url FROM product_media m WHERE m.product_id = p.id ORDER BY m.position LIMIT 1), '') AS image_url
		FROM (SELECT i.product_slug, max(i.name) AS name, sum(i.quantity)::int AS quantity, sum(i.quantity * i.unit_cents)::int AS sales_cents
		      FROM order_items i JOIN orders o ON o.id = i.order_id
		      WHERE `+Sold+` AND (o.created_at AT TIME ZONE 'Europe/Paris')::date >= `+since+`
		      GROUP BY i.product_slug) sold
		LEFT JOIN products p ON p.handle = sold.product_slug
		ORDER BY sold.sales_cents DESC, sold.product_slug LIMIT $2`, days, topProducts)
	return out, err
}

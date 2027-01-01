package orders

import (
	"context"

	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/staff"
)

// Overview feeds the home page of the back office.
type Overview struct {
	// Days are the last 30, today included, in Paris time.
	Days []Day `json:"days"`
	// PreviousCents are the sales of the 30 days before, to compare.
	PreviousCents  int `json:"previousCents"`
	PreviousOrders int `json:"previousOrders"`
	// What is waiting for someone.
	ToPrepare       int `json:"toPrepare"`
	ToShip          int `json:"toShip"`
	Returns         int `json:"returns"`
	ToRefund        int `json:"toRefund"`
	UnsureRefunds   int `json:"unsureRefunds"`
	FailedCheckouts int `json:"failedCheckouts"`
	FailedEmails    int `json:"failedEmails"`
	OpenMessages    int `json:"openMessages"`
	LowStock        int `json:"lowStock"`
}

type Day struct {
	Day string `json:"day" db:"day"`
	// Orders leaves out cancelled and refunded ones; SalesCents is what the shop keeps of the others.
	Orders     int `json:"orders" db:"orders"`
	SalesCents int `json:"salesCents" db:"sales_cents"`
}

// LowStock is the number of units from which a variant is reported.
const lowStock = 3

// Sold leaves out the orders "o" that brought nothing in the end.
const Sold = `o.status NOT IN ('cancelled', 'refunded')`

// KeptCents is what the shop keeps of an order "o".
const KeptCents = `CASE WHEN ` + Sold + ` THEN o.total_cents - coalesce(
	(SELECT sum(r.amount_cents) FROM refunds r WHERE r.order_id = o.id AND r.status = 'succeeded'), 0) ELSE 0 END`

const sales = `
	WITH sales AS (SELECT (o.created_at AT TIME ZONE 'Europe/Paris')::date AS day, ` + KeptCents + ` AS cents FROM orders o WHERE ` + Sold + `),
	today AS (SELECT (now() AT TIME ZONE 'Europe/Paris')::date AS day)`

// period holds the last days, today included, and the totals of as many days before them.
type period struct {
	days           []Day
	previousCents  int
	previousOrders int
}

func (s Store) period(ctx context.Context, span int) (period, error) {
	var out period
	var err error
	out.days, err = collect[Day](ctx, s.Pool, sales+`
		SELECT to_char(d.day, 'YYYY-MM-DD') AS day, count(sales.day)::int AS orders, coalesce(sum(sales.cents), 0)::int AS sales_cents
		FROM today, generate_series(today.day - ($1::int - 1), today.day, interval '1 day') AS d (day) LEFT JOIN sales ON sales.day = d.day::date
		GROUP BY d.day ORDER BY d.day`, span)
	if err != nil {
		return out, err
	}
	err = s.Pool.QueryRow(ctx, sales+`
		SELECT coalesce(sum(sales.cents), 0)::int, count(*)::int FROM sales, today
		WHERE sales.day BETWEEN today.day - (2 * $1::int - 1) AND today.day - $1::int`, span).
		Scan(&out.previousCents, &out.previousOrders)
	return out, err
}

// Overview holds only what the account has access to; the rest is zero.
func (s Store) Overview(ctx context.Context, user staff.User) (Overview, error) {
	last, err := s.period(ctx, 30)
	out := Overview{Days: last.days, PreviousCents: last.previousCents, PreviousOrders: last.previousOrders}
	if err != nil {
		return out, err
	}
	err = s.Pool.QueryRow(ctx, `
		SELECT count(*) FILTER (WHERE status = 'paid'), count(*) FILTER (WHERE status = 'processing'),
		       count(*) FILTER (WHERE status = 'return_requested'), count(*) FILTER (WHERE status IN ('returned', 'cancelled')),
		       (SELECT count(*) FROM refunds WHERE status = 'requested'),
		       (SELECT count(*) FROM failed_checkouts),
		       (SELECT count(*) FROM emails WHERE status = 'failed' AND ($2 OR kind <> $3)),
		       (SELECT count(*) FROM support_requests WHERE status = 'open'),
		       (SELECT count(*) FROM product_variants v JOIN products p ON p.id = v.product_id
		        WHERE p.status = 'active' AND v.track_inventory AND v.stock <= $1)
		FROM orders`, lowStock, user.Can(staff.Customers), mail.SupportReply).
		Scan(&out.ToPrepare, &out.ToShip, &out.Returns, &out.ToRefund, &out.UnsureRefunds, &out.FailedCheckouts, &out.FailedEmails, &out.OpenMessages, &out.LowStock)
	return out.visibleTo(user), err
}

// visibleTo leaves out what the account has no access to.
func (o Overview) visibleTo(user staff.User) Overview {
	if !user.Can(staff.Analytics) {
		o.Days, o.PreviousCents, o.PreviousOrders = []Day{}, 0, 0
	}
	if !user.Can(staff.Orders) {
		o.ToPrepare, o.ToShip, o.Returns, o.ToRefund, o.FailedCheckouts, o.FailedEmails = 0, 0, 0, 0, 0, 0
	}
	if !user.Can(staff.Refunds) {
		o.UnsureRefunds = 0
	}
	if !user.Can(staff.Customers) {
		o.OpenMessages = 0
	}
	if !user.Can(staff.Products) {
		o.LowStock = 0
	}
	return o
}

package customers

import (
	"context"
	"encoding/json"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/orders"
	"nuzo/backend/internal/web"
)

type Store struct{ Pool *pgxpool.Pool }

const (
	// latest caps the orders and messages of one customer.
	latest    = 50
	maxNote   = 2000
	loyaltyOn = `NOT (order_id IS NULL AND expires_at IS NOT NULL AND expires_at <= now())` // same as nuzo/lib/loyalty/active.ts
)

var errNotFound = web.NotFound("Ce client n’existe pas.")

// people is everyone who signed in, ordered, saved an address, wrote or kept a favourite. The
// address of a guest order is typed freely: its name and phone only serve for want of better.
const people = `
	WITH seen AS (
		SELECT email, created_at AS at, true AS account FROM customers
		UNION ALL SELECT coalesce(account_email, lower(email)), created_at, account_email IS NOT NULL FROM orders
		UNION ALL SELECT account_email, created_at, true FROM addresses
		UNION ALL SELECT account_email, created_at, true FROM support_requests
		UNION ALL SELECT account_email, created_at, true FROM wishlist_items
		UNION ALL SELECT account_email, updated_at, true FROM account_snapshots
	), met AS (
		SELECT email, min(at) AS first_seen, max(at) AS last_seen, bool_or(account) AS has_account FROM seen GROUP BY email
	), bought AS (
		SELECT coalesce(o.account_email, lower(o.email)) AS email, count(*)::int AS order_count, count(*) FILTER (WHERE ` + orders.Sold + `)::int AS kept_orders, sum(` + orders.KeptCents + `)::int AS spent_cents,
		       (array_agg(o.customer_name ORDER BY (o.account_email IS NULL), o.created_at DESC))[1] AS name
		FROM orders o GROUP BY 1
	), people AS (
		SELECT m.email, m.first_seen, m.last_seen, m.has_account, coalesce(b.order_count, 0) AS order_count, coalesce(b.kept_orders, 0) AS kept_orders, coalesce(b.spent_cents, 0) AS spent_cents,
		       coalesce(nullif(trim(concat_ws(' ', c.first_name, c.last_name)), ''), b.name, '') AS name
		FROM met m LEFT JOIN bought b ON b.email = m.email LEFT JOIN customers c ON c.email = m.email
	)`

// segments are the filters offered above the table.
var segments = map[string]string{
	"":          `true`,
	"account":   `has_account`,
	"guest":     `NOT has_account`,
	"returning": `order_count > 1`,
	"never":     `order_count = 0`,
}

func (s Store) List(ctx context.Context, search, segment string, page web.Page) (web.List[Row], error) {
	list := web.List[Row]{}
	condition, known := segments[segment]
	if !known {
		return list, web.BadRequest("Filtre inconnu.")
	}
	from := ` FROM people WHERE (email ILIKE $1 OR name ILIKE $1) AND ` + condition
	pattern := web.LikePattern(search)
	if err := s.Pool.QueryRow(ctx, people+`SELECT count(*)`+from, pattern).Scan(&list.Total); err != nil {
		return list, err
	}
	var err error
	list.Items, err = collect[Row](ctx, s.Pool, people+`SELECT *`+from+` ORDER BY last_seen DESC, email LIMIT $2 OFFSET $3`, pattern, page.Limit, page.Offset)
	return list, err
}

func collect[T any](ctx context.Context, pool *pgxpool.Pool, sql string, args ...any) ([]T, error) {
	rows, err := pool.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[T])
}

func (s Store) find(ctx context.Context, email string) (Row, error) {
	rows, err := collect[Row](ctx, s.Pool, people+`SELECT * FROM people WHERE email = $1`, strings.ToLower(strings.TrimSpace(email)))
	if err != nil {
		return Row{}, err
	}
	if len(rows) == 0 {
		return Row{}, errNotFound
	}
	return rows[0], nil
}

func (s Store) Get(ctx context.Context, email string) (Customer, error) {
	row, err := s.find(ctx, email)
	if err != nil {
		return Customer{}, err
	}
	customer := Customer{Row: row}
	var cart []byte
	err = s.Pool.QueryRow(ctx, `
		SELECT (SELECT to_char(birth_date, 'YYYY-MM-DD') FROM customers WHERE email = $1), (SELECT gender::text FROM customers WHERE email = $1),
		       coalesce((SELECT phone FROM addresses WHERE account_email = $1 ORDER BY is_default DESC, created_at DESC LIMIT 1),
		                (SELECT phone FROM orders WHERE coalesce(account_email, lower(email)) = $1 AND phone IS NOT NULL ORDER BY (account_email IS NULL), created_at DESC LIMIT 1)),
		       (SELECT email_verified_at IS NOT NULL FROM password_credentials WHERE email = $1),
		       coalesce((SELECT sum(points) FROM loyalty_entries WHERE account_email = $1 AND `+loyaltyOn+`), 0)::int,
		       coalesce((SELECT note FROM customer_notes WHERE email = $1), ''),
		       (SELECT cart FROM account_snapshots WHERE account_email = $1)`, row.Email).
		Scan(&customer.BirthDate, &customer.Gender, &customer.Phone, &customer.PasswordConfirmed, &customer.Points, &customer.Note, &cart)
	if err != nil {
		return Customer{}, err
	}
	if err := s.loadLists(ctx, &customer); err != nil {
		return Customer{}, err
	}
	customer.Cart, err = s.cart(ctx, cart)
	return customer, err
}

func (s Store) loadLists(ctx context.Context, customer *Customer) (err error) {
	if customer.Addresses, err = collect[Address](ctx, s.Pool, `
		SELECT id, first_name, last_name, phone, line1, line2, postal_code, city, country, is_default
		FROM addresses WHERE account_email = $1 ORDER BY is_default DESC, created_at`, customer.Email); err != nil {
		return err
	}
	if customer.Orders, err = collect[Order](ctx, s.Pool, `
		SELECT id, number, status::text AS status, total_cents, created_at, account_email IS NULL AS guest
		FROM orders WHERE coalesce(account_email, lower(email)) = $1 ORDER BY created_at DESC, id LIMIT $2`, customer.Email, latest); err != nil {
		return err
	}
	if customer.Messages, err = collect[Message](ctx, s.Pool, `
		SELECT id, subject, status::text AS status, created_at FROM support_requests WHERE account_email = $1 ORDER BY created_at DESC LIMIT $2`, customer.Email, latest); err != nil {
		return err
	}
	if customer.Reviews, err = collect[Review](ctx, s.Pool, `
		SELECT r.id, coalesce(p.title, r.product_slug) AS product_title, r.rating, r.body, r.hidden, r.created_at
		FROM product_reviews r LEFT JOIN products p ON p.handle = r.product_slug WHERE r.account_email = $1 ORDER BY r.created_at DESC`, customer.Email); err != nil {
		return err
	}
	customer.Favourites, err = collect[Product](ctx, s.Pool, `
		SELECT w.product_slug AS slug, `+productColumns+` FROM wishlist_items w LEFT JOIN products p ON p.handle = w.product_slug
		WHERE w.account_email = $1 ORDER BY w.created_at`, customer.Email)
	return err
}

const productColumns = `coalesce(p.id::text, '') AS id, coalesce(p.title, '') AS title,
	coalesce((SELECT m.url FROM product_media m WHERE m.product_id = p.id ORDER BY m.position LIMIT 1), '') AS image_url`

// cart reads what a browser sent: lines that make no sense are left out.
func (s Store) cart(ctx context.Context, raw []byte) ([]CartLine, error) {
	lines := []CartLine{}
	var entries []json.RawMessage
	if json.Unmarshal(raw, &entries) != nil {
		return lines, nil
	}
	slugs := []string{}
	for _, entry := range entries {
		var line struct {
			Slug     string `json:"slug"`
			ColorID  string `json:"colorId"`
			Quantity int    `json:"quantity"`
		}
		if json.Unmarshal(entry, &line) != nil || line.Slug == "" || line.Quantity < 1 {
			continue
		}
		slugs = append(slugs, line.Slug)
		lines = append(lines, CartLine{Product: Product{Slug: line.Slug}, ColorID: line.ColorID, Quantity: line.Quantity})
	}
	products, err := collect[Product](ctx, s.Pool, `SELECT p.handle AS slug, `+productColumns+` FROM products p WHERE p.handle = ANY($1)`, slugs)
	if err != nil {
		return nil, err
	}
	bySlug := map[string]Product{}
	for _, product := range products {
		bySlug[product.Slug] = product
	}
	for i := range lines {
		if product, ok := bySlug[lines[i].Slug]; ok {
			lines[i].Product = product
		}
	}
	return lines, nil
}

// SaveNote replaces the private note; an empty one is removed.
func (s Store) SaveNote(ctx context.Context, email, note, staffEmail string) (string, error) {
	note = strings.TrimSpace(note)
	if len([]rune(note)) > maxNote {
		return "", web.Invalid(map[string]string{"note": "Note trop longue (2000 caractères au plus)."})
	}
	customer, err := s.find(ctx, email)
	if err != nil {
		return "", err
	}
	if note == "" {
		_, err = s.Pool.Exec(ctx, `DELETE FROM customer_notes WHERE email = $1`, customer.Email)
	} else {
		_, err = s.Pool.Exec(ctx, `
			INSERT INTO customer_notes (email, note, staff_email) VALUES ($1, $2, $3)
			ON CONFLICT (email) DO UPDATE SET note = excluded.note, staff_email = excluded.staff_email, updated_at = now()`, customer.Email, note, staffEmail)
	}
	return customer.Email, err
}

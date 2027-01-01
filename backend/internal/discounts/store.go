package discounts

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/web"
)

type Store struct{ Pool *pgxpool.Pool }

var errNotFound = web.NotFound("Cette réduction n’existe pas ou plus.")

const uniqueViolation = "23505"

// described is every discount with its uses and the status they give it.
const described = `(
	SELECT d.id, d.code, d.kind, d.value, d.min_subtotal_cents, d.usage_limit, d.once_per_customer, d.enabled, d.starts_at, d.ends_at,
	       d.version, d.created_at, used.used_count, used.sales_cents,
	       CASE WHEN NOT d.enabled THEN 'disabled' WHEN d.ends_at <= now() THEN 'expired' WHEN used.used_count >= d.usage_limit THEN 'used_up'
	            WHEN d.starts_at > now() THEN 'scheduled' ELSE 'active' END AS status
	FROM discounts d CROSS JOIN LATERAL (
		SELECT count(*)::int AS used_count, coalesce(sum(o.total_cents), 0)::int AS sales_cents
		FROM orders o WHERE o.discount_id = d.id AND o.status <> 'cancelled') used
) d`

func (s Store) List(ctx context.Context, search, status string, page web.Page) (web.List[Discount], error) {
	list := web.List[Discount]{}
	where := ` WHERE d.code ILIKE $1 AND ($2 = '' OR d.status = $2)`
	pattern := web.LikePattern(search)
	if err := s.Pool.QueryRow(ctx, `SELECT count(*) FROM `+described+where, pattern, status).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.Pool.Query(ctx, `SELECT * FROM `+described+where+` ORDER BY d.created_at DESC, d.id LIMIT $3 OFFSET $4`, pattern, status, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Discount])
	return list, err
}

func (s Store) Get(ctx context.Context, id string) (Discount, error) {
	rows, err := s.Pool.Query(ctx, `SELECT * FROM `+described+` WHERE d.id = $1`, id)
	if err != nil {
		return Discount{}, err
	}
	discount, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Discount])
	if errors.Is(err, pgx.ErrNoRows) {
		return Discount{}, errNotFound
	}
	return discount, err
}

func (s Store) Create(ctx context.Context, input Input) (Discount, error) {
	in, err := valid(input)
	if err != nil {
		return Discount{}, err
	}
	var id string
	err = s.Pool.QueryRow(ctx, `
		INSERT INTO discounts (code, kind, value, min_subtotal_cents, usage_limit, once_per_customer, enabled, starts_at, ends_at)
		VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
		in.Code, in.Kind, in.Value, in.MinSubtotalCents, in.UsageLimit, in.OncePerCustomer, in.Enabled, in.StartsAt, in.EndsAt).Scan(&id)
	if err != nil {
		return Discount{}, translate(err)
	}
	return s.Get(ctx, id)
}

func (s Store) Update(ctx context.Context, id string, input Input) (Discount, error) {
	in, err := valid(input)
	if err != nil {
		return Discount{}, err
	}
	tag, err := s.Pool.Exec(ctx, `
		UPDATE discounts SET code = $3, kind = $4, value = $5, min_subtotal_cents = $6, usage_limit = $7, once_per_customer = $8,
			enabled = $9, starts_at = $10, ends_at = $11, version = version + 1, updated_at = now()
		WHERE id = $1 AND version = $2`,
		id, in.Version, in.Code, in.Kind, in.Value, in.MinSubtotalCents, in.UsageLimit, in.OncePerCustomer, in.Enabled, in.StartsAt, in.EndsAt)
	if err != nil {
		return Discount{}, translate(err)
	}
	saved, err := s.Get(ctx, id)
	if err == nil && tag.RowsAffected() == 0 {
		return Discount{}, web.Conflict("Cette réduction a été modifiée entre-temps. Rechargez la page.")
	}
	return saved, err
}

// Delete keeps the code written on past orders.
func (s Store) Delete(ctx context.Context, id string) error {
	tag, err := s.Pool.Exec(ctx, `DELETE FROM discounts WHERE id = $1`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return errNotFound
	}
	return err
}

func translate(err error) error {
	var refused *pgconn.PgError
	if errors.As(err, &refused) && refused.Code == uniqueViolation {
		return web.Invalid(map[string]string{"code": "Ce code existe déjà."})
	}
	return err
}

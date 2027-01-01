// Package reviews moderates the product reviews left by customers.
package reviews

import (
	"context"
	"net/http"
	"strconv"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

type Handler struct{ Pool *pgxpool.Pool }

type Review struct {
	ID           int     `json:"id" db:"id"`
	ProductID    *string `json:"productId" db:"product_id"`
	ProductTitle string  `json:"productTitle" db:"product_title"`
	// AccountEmail is empty for those without access to the customers.
	AccountEmail string    `json:"accountEmail" db:"account_email"`
	AuthorName   string    `json:"authorName" db:"author_name"`
	Rating       int       `json:"rating" db:"rating"`
	Body         string    `json:"body" db:"body"`
	Hidden       bool      `json:"hidden" db:"hidden"`
	CreatedAt    time.Time `json:"createdAt" db:"created_at"`
}

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/reviews", web.Handler(h.list))
	mux.Handle("PUT /api/admin/reviews/{id}/hidden", web.Handler(h.setHidden))
}

const from = ` FROM product_reviews r LEFT JOIN products p ON p.handle = r.product_slug
	WHERE (r.author_name ILIKE $1 OR ($2 AND r.account_email ILIKE $1) OR r.body ILIKE $1 OR coalesce(p.title, r.product_slug) ILIKE $1) AND `

var states = map[string]string{"": `true`, "visible": `NOT r.hidden`, "hidden": `r.hidden`, "low": `r.rating <= 2`}

func (h Handler) list(w http.ResponseWriter, r *http.Request) error {
	state, known := states[r.URL.Query().Get("status")]
	if !known {
		return web.BadRequest("Filtre inconnu.")
	}
	list, err := h.find(r.Context(), web.LikePattern(r.URL.Query().Get("q")), state, staff.Current(r.Context()).Can(staff.Customers), web.PageFrom(r))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

func (h Handler) find(ctx context.Context, pattern, state string, addresses bool, page web.Page) (web.List[Review], error) {
	list := web.List[Review]{}
	if err := h.Pool.QueryRow(ctx, `SELECT count(*)`+from+state, pattern, addresses).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := h.Pool.Query(ctx, `
		SELECT r.id, p.id AS product_id, coalesce(p.title, r.product_slug) AS product_title, CASE WHEN $2 THEN r.account_email ELSE '' END AS account_email, r.author_name, r.rating, r.body, r.hidden, r.created_at`+
		from+state+` ORDER BY r.created_at DESC, r.id DESC LIMIT $3 OFFSET $4`, pattern, addresses, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Review])
	return list, err
}

// setHidden takes a review off the shop, or puts it back; nothing is deleted.
func (h Handler) setHidden(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Hidden bool `json:"hidden"`
	}](w, r)
	if err != nil {
		return err
	}
	missing := web.NotFound("Cet avis n’existe pas.")
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 32)
	if err != nil {
		return missing
	}
	tag, err := h.Pool.Exec(r.Context(), `UPDATE product_reviews SET hidden = $2 WHERE id = $1`, id, input.Hidden)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return missing
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

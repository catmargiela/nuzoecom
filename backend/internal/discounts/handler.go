package discounts

import (
	"net/http"
	"slices"

	"nuzo/backend/internal/web"
)

type Handler struct{ Store Store }

var statuses = []string{"", "active", "scheduled", "expired", "used_up", "disabled"}

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/discounts", web.Handler(h.list))
	mux.Handle("POST /api/admin/discounts", web.Handler(h.create))
	mux.Handle("GET /api/admin/discounts/{id}", web.Handler(h.get))
	mux.Handle("PUT /api/admin/discounts/{id}", web.Handler(h.update))
	mux.Handle("DELETE /api/admin/discounts/{id}", web.Handler(h.remove))
}

func reply(w http.ResponseWriter, status int, value any, err error) error {
	if err != nil {
		return err
	}
	web.WriteJSON(w, status, value)
	return nil
}

func (h Handler) list(w http.ResponseWriter, r *http.Request) error {
	status := r.URL.Query().Get("status")
	if !slices.Contains(statuses, status) {
		return web.BadRequest("Statut inconnu.")
	}
	list, err := h.Store.List(r.Context(), r.URL.Query().Get("q"), status, web.PageFrom(r))
	return reply(w, http.StatusOK, list, err)
}

func (h Handler) create(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[Input](w, r)
	if err != nil {
		return err
	}
	discount, err := h.Store.Create(r.Context(), input)
	return reply(w, http.StatusCreated, discount, err)
}

func (h Handler) get(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	discount, err := h.Store.Get(r.Context(), id)
	return reply(w, http.StatusOK, discount, err)
}

func (h Handler) update(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[Input](w, r)
	if err != nil {
		return err
	}
	discount, err := h.Store.Update(r.Context(), id, input)
	return reply(w, http.StatusOK, discount, err)
}

func (h Handler) remove(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	if err := h.Store.Delete(r.Context(), id); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

package customers

import (
	"net/http"

	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/web"
)

type Handler struct{ Store Store }

// AdminRoutes must be mounted behind staff.Handler.Require. E-mails travel in the query or
// the body, never in the path: paths are written to the logs.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/customers", web.Handler(h.list))
	mux.Handle("GET /api/admin/customers/export.csv", web.Handler(h.export))
	mux.Handle("GET /api/admin/customers/detail", web.Handler(h.get))
	mux.Handle("PUT /api/admin/customers/note", web.Handler(h.saveNote))
}

func (h Handler) list(w http.ResponseWriter, r *http.Request) error {
	query := r.URL.Query()
	list, err := h.Store.List(r.Context(), query.Get("q"), query.Get("segment"), web.PageFrom(r))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

func (h Handler) respond(w http.ResponseWriter, r *http.Request, email string) error {
	customer, err := h.Store.Get(r.Context(), email)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, customer)
	return nil
}

func (h Handler) get(w http.ResponseWriter, r *http.Request) error {
	return h.respond(w, r, r.URL.Query().Get("email"))
}

func (h Handler) saveNote(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Email string `json:"email"`
		Note  string `json:"note"`
	}](w, r)
	if err != nil {
		return err
	}
	email, err := h.Store.SaveNote(r.Context(), input.Email, input.Note, staff.Current(r.Context()).Email)
	if err != nil {
		return err
	}
	return h.respond(w, r, email)
}

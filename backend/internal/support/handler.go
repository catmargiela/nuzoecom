package support

import (
	"net/http"

	"nuzo/backend/internal/web"
)

type Handler struct{ Store Store }

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/messages", web.Handler(h.list))
	mux.Handle("GET /api/admin/messages/{id}", web.Handler(h.get))
	mux.Handle("POST /api/admin/messages/{id}/reply", web.Handler(h.reply))
	mux.Handle("PUT /api/admin/messages/{id}/closed", web.Handler(h.setClosed))
}

func (h Handler) list(w http.ResponseWriter, r *http.Request) error {
	query := r.URL.Query()
	list, err := h.Store.List(r.Context(), query.Get("status"), query.Get("q"), web.PageFrom(r))
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, list)
	return nil
}

// respond runs a change, if any, then answers with the message as it now is.
func (h Handler) respond(w http.ResponseWriter, r *http.Request, change func(id string) error) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	if change != nil {
		if err := change(id); err != nil {
			return err
		}
	}
	message, err := h.Store.Get(r.Context(), id)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, message)
	return nil
}

func (h Handler) get(w http.ResponseWriter, r *http.Request) error { return h.respond(w, r, nil) }

func (h Handler) reply(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Reply string `json:"reply"`
	}](w, r)
	if err != nil {
		return err
	}
	return h.respond(w, r, func(id string) error { return h.Store.Reply(r.Context(), id, input.Reply) })
}

func (h Handler) setClosed(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Closed bool `json:"closed"`
	}](w, r)
	if err != nil {
		return err
	}
	return h.respond(w, r, func(id string) error { return h.Store.SetClosed(r.Context(), id, input.Closed) })
}

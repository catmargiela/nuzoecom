package staff

import (
	"log/slog"
	"net/http"

	"nuzo/backend/internal/web"
)

// AdminRoutes must be mounted behind Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/session", web.Handler(h.Me))
	mux.Handle("PUT /api/admin/session/password", web.Handler(h.changePassword))
	mux.Handle("GET /api/admin/staff", web.Handler(h.team))
	mux.Handle("POST /api/admin/staff", web.Handler(h.invite))
	mux.Handle("PUT /api/admin/staff/{id}/access", web.Handler(h.setAccess))
	mux.Handle("POST /api/admin/staff/{id}/reset", web.Handler(h.reset))
	mux.Handle("PUT /api/admin/staff/{id}/disabled", web.Handler(h.setDisabled))
}

func (h Handler) actor(r *http.Request) (Actor, error) {
	session, err := r.Cookie(h.cookieName(sessionCookie))
	if err != nil {
		return Actor{}, unauthorized
	}
	return Actor{Current(r.Context()), session.Value}, nil
}

func (h Handler) team(w http.ResponseWriter, r *http.Request) error {
	members, err := h.Store.Team(r.Context())
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, members)
	return nil
}

// firstPassword is the only answer that ever holds a password, and only once.
type firstPassword struct {
	InitialPassword string `json:"initialPassword"`
}

func (h Handler) invite(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Email string `json:"email"`
		Name  string `json:"name"`
		Access
		Password string `json:"password"`
	}](w, r)
	if err != nil {
		return err
	}
	actor, err := h.actor(r)
	if err != nil {
		return err
	}
	password, err := h.Store.Invite(r.Context(), actor, input.Email, input.Name, input.Access, input.Password)
	if err != nil {
		return err
	}
	slog.Info("staff account created", "by", actor.ID)
	web.WriteJSON(w, http.StatusOK, firstPassword{password})
	return nil
}

func (h Handler) reset(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[struct {
		Password string `json:"password"`
	}](w, r)
	if err != nil {
		return err
	}
	actor, err := h.actor(r)
	if err != nil {
		return err
	}
	password, err := h.Store.Reset(r.Context(), actor, id, input.Password)
	if err != nil {
		return err
	}
	slog.Info("staff account reset", "staff", id, "by", actor.ID)
	web.WriteJSON(w, http.StatusOK, firstPassword{password})
	return nil
}

func (h Handler) setAccess(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[struct {
		Access
		Password string `json:"password"`
	}](w, r)
	if err != nil {
		return err
	}
	actor, err := h.actor(r)
	if err != nil {
		return err
	}
	if err := h.Store.SetAccess(r.Context(), actor, id, input.Access, input.Password); err != nil {
		return err
	}
	slog.Info("staff permissions changed", "staff", id, "owner", input.Owner, "permissions", input.Permissions, "by", actor.ID)
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (h Handler) setDisabled(w http.ResponseWriter, r *http.Request) error {
	id, err := web.PathID(r)
	if err != nil {
		return err
	}
	input, err := web.ReadJSON[struct {
		Disabled bool   `json:"disabled"`
		Password string `json:"password"`
	}](w, r)
	if err != nil {
		return err
	}
	actor, err := h.actor(r)
	if err != nil {
		return err
	}
	if err := h.Store.SetDisabled(r.Context(), actor, id, input.Disabled, input.Password); err != nil {
		return err
	}
	slog.Info("staff account access changed", "staff", id, "disabled", input.Disabled, "by", actor.ID)
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (h Handler) changePassword(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[struct {
		Password string `json:"password"`
		Next     string `json:"next"`
	}](w, r)
	if err != nil {
		return err
	}
	actor, err := h.actor(r)
	if err != nil {
		return err
	}
	if err := h.Store.ChangePassword(r.Context(), actor, input.Password, input.Next); err != nil {
		return err
	}
	w.WriteHeader(http.StatusNoContent)
	return nil
}

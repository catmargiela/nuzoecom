package staff

import (
	"context"
	"net/http"
	"sync"
	"time"

	"github.com/go-webauthn/webauthn/webauthn"

	"nuzo/backend/internal/web"
)

const (
	maxPerAccountAndIP = 10
	maxPerIP           = 30
	// High on purpose: a low limit per account alone would let anyone lock its owner out.
	maxPerAccount = 200
)

type Handler struct {
	Store        Store
	Passkeys     *webauthn.WebAuthn
	CookieSecure bool
	TrustProxy   bool
	Shop         Shop
}

type contextKey struct{}

// Current is the signed-in account; only valid behind Require.
func Current(ctx context.Context) User {
	user, _ := ctx.Value(contextKey{}).(User)
	return user
}

const (
	sessionCookie = "nuzo_admin"
	// loginCookie links the passkey step to the password that came before it.
	loginCookie = "nuzo_admin_login"
)

func (h Handler) cookieName(name string) string {
	// __Host- makes browsers refuse the cookie unless it is Secure and bound to this host.
	if h.CookieSecure {
		return "__Host-" + name
	}
	return name
}

func (h Handler) cookie(name, value string, maxAge int) *http.Cookie {
	return &http.Cookie{
		Name: h.cookieName(name), Value: value, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: h.CookieSecure, SameSite: http.SameSiteStrictMode,
	}
}

var unauthorized = &web.Error{Status: http.StatusUnauthorized, Code: "unauthorized", Message: "Connectez-vous pour continuer."}

// Require lets only signed-in staff through.
func (h Handler) Require(next http.Handler) http.Handler {
	return web.Handler(func(w http.ResponseWriter, r *http.Request) error {
		cookie, err := r.Cookie(h.cookieName(sessionCookie))
		if err != nil {
			return unauthorized
		}
		user, err := h.Store.sessionUser(r.Context(), cookie.Value)
		if err != nil {
			return err
		}
		if user == nil {
			return unauthorized
		}
		w.Header().Set("Cache-Control", "no-store")
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), contextKey{}, *user)))
		return nil
	})
}

// decoyHash gives unknown accounts the same work as real ones, so answers take the same time.
var decoyHash = sync.OnceValues(func() (string, error) { return HashPassword("decoy-password-never-used") })

type loginInput struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

// Login checks the password, then asks for the passkey: it opens no session by itself.
func (h Handler) Login(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[loginInput](w, r)
	if err != nil {
		return err
	}
	email := normaliseEmail(input.Email)
	if email == "" || len(email) > 254 || input.Password == "" || len(input.Password) > passwordMax*4 {
		return web.BadRequest("Indiquez votre e-mail et votre mot de passe.")
	}
	if err := h.limit(r, email); err != nil {
		return err
	}
	user, hash, err := h.Store.credential(r.Context(), email)
	if err != nil {
		return err
	}
	if user == nil {
		if hash, err = decoyHash(); err != nil {
			return err
		}
	}
	valid, err := verifyQueued(r.Context(), input.Password, hash)
	if err != nil {
		return err
	}
	if !valid || user == nil {
		return &web.Error{Status: http.StatusUnauthorized, Code: "bad_credentials", Message: "E-mail ou mot de passe incorrect."}
	}
	return h.askPasskey(w, r, *user, hash)
}

func (h Handler) askPasskey(w http.ResponseWriter, r *http.Request, user User, hash string) error {
	step, token, err := h.begin(r.Context(), user, hash)
	if err != nil {
		return err
	}
	http.SetCookie(w, h.cookie(loginCookie, token, int(loginLifetime/time.Second)))
	w.Header().Set("Cache-Control", "no-store")
	web.WriteJSON(w, http.StatusOK, step)
	return nil
}

type resumeInput struct {
	Token string `json:"token"`
}

// Resume goes on, in the back office, with a sign-in whose password was given on the
// storefront (nuzo/lib/auth/staff-handoff.ts). The token is exchanged for a new one.
func (h Handler) Resume(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[resumeInput](w, r)
	if err != nil {
		return err
	}
	user, hash, err := h.Store.exchangeLogin(r.Context(), input.Token)
	if err != nil {
		return err
	}
	if user == nil {
		return loginExpired
	}
	return h.askPasskey(w, r, *user, hash)
}

func (h Handler) limit(r *http.Request, email string) error {
	ip := web.ClientIP(r, h.TrustProxy)
	checks := []struct {
		key string
		max int
	}{
		{"staff-ip:" + ip, maxPerIP},
		{"staff:" + email + ":" + ip, maxPerAccountAndIP},
		{"staff:" + email, maxPerAccount},
	}
	for _, check := range checks {
		allowed, err := h.Store.claimAttempt(r.Context(), check.key, check.max)
		if err != nil {
			return err
		}
		if !allowed {
			return &web.Error{Status: http.StatusTooManyRequests, Code: "too_many_attempts", Message: "Trop de tentatives. Réessayez dans une heure."}
		}
	}
	return nil
}

func (h Handler) Logout(w http.ResponseWriter, r *http.Request) error {
	if cookie, err := r.Cookie(h.cookieName(sessionCookie)); err == nil {
		if err := h.Store.deleteSession(r.Context(), cookie.Value); err != nil {
			return err
		}
	}
	http.SetCookie(w, h.cookie(sessionCookie, "", -1))
	h.setShopCookie(w, "", -1)
	w.WriteHeader(http.StatusNoContent)
	return nil
}

func (h Handler) Me(w http.ResponseWriter, r *http.Request) error {
	if err := h.shareWithShop(w, r); err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, Current(r.Context()))
	return nil
}

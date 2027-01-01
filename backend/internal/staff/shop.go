package staff

import (
	"context"
	"crypto/sha256"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// shopCookie tells the storefront who is signed in here (nuzo/lib/auth/staff-session.ts reads
// it), so that staff have one session for both. It opens a customer account there, nothing here.
const shopCookie = "nuzo_staff"

// Shop says whether browsers can share a cookie with the storefront, and for which domain.
type Shop struct {
	Shared bool
	// Domain is empty when both are on the same host, as on a dev machine.
	Domain string
}

// NewShop needs the back office to be on the storefront's host or on a subdomain of it.
func NewShop(adminURLs []string, siteURL string) Shop {
	site, err := url.Parse(siteURL)
	if err != nil || site.Hostname() == "" || len(adminURLs) == 0 {
		return Shop{}
	}
	admin, err := url.Parse(adminURLs[0])
	if err != nil {
		return Shop{}
	}
	if admin.Hostname() == site.Hostname() {
		return Shop{Shared: true}
	}
	if strings.HasSuffix(admin.Hostname(), "."+site.Hostname()) {
		return Shop{Shared: true, Domain: site.Hostname()}
	}
	return Shop{}
}

// shopToken cannot be turned back into the session it comes from.
func shopToken(session string) string {
	sum := sha256.Sum256([]byte("nuzo shop session\x00" + session))
	return encoding.EncodeToString(sum[:])
}

func (h Handler) shopCookieName() string {
	// Not __Host-: that prefix forbids the Domain this cookie is there for.
	if h.CookieSecure {
		return "__Secure-" + shopCookie
	}
	return shopCookie
}

func (h Handler) setShopCookie(w http.ResponseWriter, value string, maxAge int) {
	if !h.Shop.Shared {
		return
	}
	// Lax: someone who follows a link to the shop from another site is still signed in.
	http.SetCookie(w, &http.Cookie{
		Name: h.shopCookieName(), Value: value, Domain: h.Shop.Domain, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: h.CookieSecure, SameSite: http.SameSiteLaxMode,
	})
}

// shareWithShop gives the browser the storefront's cookie of its session when it lacks it.
func (h Handler) shareWithShop(w http.ResponseWriter, r *http.Request) error {
	session, err := r.Cookie(h.cookieName(sessionCookie))
	if err != nil || !h.Shop.Shared {
		return nil
	}
	token := shopToken(session.Value)
	if current, err := r.Cookie(h.shopCookieName()); err == nil && current.Value == token {
		return nil
	}
	expires, err := h.Store.openShop(r.Context(), session.Value)
	if err != nil {
		return err
	}
	h.setShopCookie(w, token, int(time.Until(expires)/time.Second))
	return nil
}

// openShop makes the storefront accept a session, and returns when it ends.
func (s Store) openShop(ctx context.Context, session string) (time.Time, error) {
	var expires time.Time
	err := s.Pool.QueryRow(ctx, `UPDATE staff_sessions SET shop_token_hash = $2 WHERE token_hash = $1 RETURNING expires_at`,
		hashToken(session), hashToken(shopToken(session))).Scan(&expires)
	return expires, err
}

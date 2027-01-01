package server_test

import (
	"context"
	"crypto/sha256"
	"net/http"
	"net/http/httptest"
	"net/url"
	"testing"

	"nuzo/backend/internal/config"
	"nuzo/backend/internal/server"
	"nuzo/backend/internal/staff"
)

func TestNewShop(t *testing.T) {
	for _, tc := range []struct {
		admin, site string
		want        staff.Shop
	}{
		{"https://admin.shop.test", "https://shop.test", staff.Shop{Shared: true, Domain: "shop.test"}},
		{"http://localhost:8080", "http://localhost:3000", staff.Shop{Shared: true}},
		{"https://admin.shop.test", "https://op.test", staff.Shop{}},
		{"https://admin-shop.test", "https://shop.test", staff.Shop{}},
		{"https://admin.shop.test", "", staff.Shop{}},
	} {
		if got := staff.NewShop([]string{tc.admin}, tc.site); got != tc.want {
			t.Errorf("%s with %s: %+v, want %+v", tc.admin, tc.site, got, tc.want)
		}
	}
}

// shopCookie answers what one request sets for the storefront, nil when nothing.
func (c *client) shopCookie(handler http.Handler, method string, cookies ...*http.Cookie) *http.Cookie {
	c.t.Helper()
	req, err := http.NewRequestWithContext(context.Background(), method, "/api/admin/session", nil)
	must(c.t, err)
	for _, cookie := range cookies {
		req.AddCookie(cookie)
	}
	recorder := httptest.NewRecorder()
	handler.ServeHTTP(recorder, req)
	for _, cookie := range recorder.Result().Cookies() {
		if cookie.Name == "__Secure-nuzo_staff" {
			return cookie
		}
	}
	return nil
}

func TestShopSessionFollowsTheBackOffice(t *testing.T) {
	c := newClient(t)
	c.login()
	home, err := url.Parse(c.base)
	must(t, err)
	var session *http.Cookie
	for _, cookie := range c.http.Jar.Cookies(home) {
		if cookie.Name == "nuzo_admin" {
			session = &http.Cookie{Name: "__Host-nuzo_admin", Value: cookie.Value}
		}
	}
	if session == nil {
		t.Fatal("no session")
	}
	live := server.New(config.Config{MediaDir: t.TempDir(), CookieSecure: true, AdminURLs: []string{"https://admin.shop.test"}, SiteURL: "https://shop.test"}, c.pool, server.Services{Outbox: c.outbox})

	given := c.shopCookie(live, "GET", session)
	if given == nil || given.Domain != "shop.test" || !given.HttpOnly || !given.Secure || given.SameSite != http.SameSiteLaxMode || given.MaxAge < 11*3600 {
		t.Fatalf("shop cookie: %+v", given)
	}
	hash := sha256.Sum256([]byte(given.Value))
	known := func() (n int) {
		must(t, c.pool.QueryRow(context.Background(), `SELECT count(*) FROM staff_sessions WHERE shop_token_hash = $1`, hash[:]).Scan(&n))
		return n
	}
	if known() != 1 {
		t.Error("the storefront would not find the session")
	}
	if again := c.shopCookie(live, "GET", session, given); again != nil {
		t.Errorf("set again for nothing: %+v", again)
	}
	// What the storefront holds opens nothing here.
	if other := c.shopCookie(live, "GET", &http.Cookie{Name: "__Host-nuzo_admin", Value: given.Value}); other != nil {
		t.Error("the shop's token opened the back office")
	}
	if gone := c.shopCookie(live, "DELETE", session); gone == nil || gone.MaxAge >= 0 || gone.Domain != "shop.test" {
		t.Errorf("signing out leaves the cookie: %+v", gone)
	}
	if known() != 0 {
		t.Error("signing out of the back office leaves the shop open")
	}
}

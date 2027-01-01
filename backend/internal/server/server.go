// Package server assembles the routes.
package server

import (
	"net/http"
	"os"

	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/adminui"
	"nuzo/backend/internal/catalog"
	"nuzo/backend/internal/config"
	"nuzo/backend/internal/customers"
	"nuzo/backend/internal/discounts"
	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/media"
	"nuzo/backend/internal/orders"
	"nuzo/backend/internal/reviews"
	"nuzo/backend/internal/settings"
	"nuzo/backend/internal/staff"
	"nuzo/backend/internal/support"
	"nuzo/backend/internal/web"
)

// Services are what the routes need from outside; tests replace them.
type Services struct {
	// Payments is nil when Stripe is not configured.
	Payments orders.Refunder
	Outbox   *mail.Outbox
	Passkeys *webauthn.WebAuthn
}

// OrderStore is shared by the routes and the background check of refunds.
func OrderStore(cfg config.Config, pool *pgxpool.Pool, services Services) orders.Store {
	return orders.Store{Pool: pool, Outbox: services.Outbox, Payments: services.Payments, SiteURL: cfg.SiteURL}
}

func New(cfg config.Config, pool *pgxpool.Pool, services Services) http.Handler {
	accounts := staff.Handler{Store: staff.Store{Pool: pool}, Passkeys: services.Passkeys, CookieSecure: cfg.CookieSecure, TrustProxy: cfg.TrustProxy, Shop: staff.NewShop(cfg.AdminURLs, cfg.SiteURL)}
	products := catalog.Handler{Store: catalog.Store{DB: pool}}
	sales := orders.Handler{Store: OrderStore(cfg, pool, services)}
	files := media.Store{Dir: cfg.MediaDir}

	// Everything under /api/admin/ needs a session, unknown paths included; only signing in and out do not.
	admin := http.NewServeMux()
	admin.Handle("GET /api/admin/session", web.Handler(accounts.Me))
	admin.Handle("POST /api/admin/files", web.Handler(files.Upload))
	products.AdminRoutes(admin)
	sales.AdminRoutes(admin)
	customers.Handler{Store: customers.Store{Pool: pool}}.AdminRoutes(admin)
	support.Handler{Store: support.Store{Pool: pool, Outbox: services.Outbox, SiteURL: cfg.SiteURL}}.AdminRoutes(admin)
	reviews.Handler{Pool: pool}.AdminRoutes(admin)
	discounts.Handler{Store: discounts.Store{Pool: pool}}.AdminRoutes(admin)
	settings.Handler{Pool: pool}.AdminRoutes(admin)
	admin.Handle("/", web.Handler(notFound))

	root := http.NewServeMux()
	root.Handle("/api/admin/", accounts.Require(admin))
	root.Handle("POST /api/admin/session", web.Handler(accounts.Login))
	root.Handle("POST /api/admin/session/passkey", web.Handler(accounts.FinishLogin))
	root.Handle("POST /api/admin/session/resume", web.Handler(accounts.Resume))
	root.Handle("DELETE /api/admin/session", web.Handler(accounts.Logout))
	products.StoreRoutes(root)
	root.Handle("GET /media/{name}", web.Handler(files.Serve))
	root.Handle("GET /healthz", web.Handler(func(w http.ResponseWriter, r *http.Request) error {
		if err := pool.Ping(r.Context()); err != nil {
			return err
		}
		web.WriteJSON(w, http.StatusOK, map[string]string{"status": "ok"})
		return nil
	}))
	root.Handle("/api/", web.Handler(notFound))
	root.Handle("/media/", web.Handler(notFound))
	if cfg.AdminDir != "" {
		root.Handle("/", adminui.Handler(os.DirFS(cfg.AdminDir)))
	} else {
		root.Handle("/", web.Handler(notFound))
	}

	return web.Common(http.NewCrossOriginProtection().Handler(root))
}

func notFound(http.ResponseWriter, *http.Request) error {
	return web.NotFound("Cette adresse n’existe pas.")
}

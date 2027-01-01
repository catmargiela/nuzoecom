// Command nuzo runs the shop's backend: serve, migrate, seed, sync, admin.
package main

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"sync"
	"syscall"
	"time"
	_ "time/tzdata" // the export needs Paris time, even on a bare server

	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/term"

	"nuzo/backend/internal/catalog"
	"nuzo/backend/internal/config"
	"nuzo/backend/internal/db"
	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/media"
	"nuzo/backend/internal/payments"
	"nuzo/backend/internal/server"
	"nuzo/backend/internal/staff"
)

const usage = `usage:
  nuzo serve                  start the HTTP server
  nuzo migrate                apply the missing migrations
  nuzo seed <images-dir>      import the storefront's former catalog
  nuzo sync <images-dir>      show what the storefront's code has and the catalog lacks
  nuzo sync <images-dir> apply  add it
  nuzo admin <e-mail> <name>  create a back-office account, or reset its password and passkey`

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	if err := run(ctx, os.Args[1:]); err != nil {
		fmt.Fprintln(os.Stderr, "error:", err)
		os.Exit(1)
	}
}

func run(ctx context.Context, args []string) error {
	if len(args) == 0 {
		return errors.New(usage)
	}
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	pool, err := pgxpool.New(ctx, cfg.DatabaseURL)
	if err != nil {
		return err
	}
	defer pool.Close()

	switch {
	case args[0] == "serve" && len(args) == 1:
		return serve(ctx, cfg, pool)
	case args[0] == "migrate" && len(args) == 1:
		applied, err := db.Migrate(ctx, pool)
		if err == nil {
			fmt.Println("applied:", applied)
		}
		return err
	case args[0] == "seed" && len(args) == 2:
		return catalog.Store{DB: pool}.Seed(ctx, args[1], media.Store{Dir: cfg.MediaDir}.Save)
	case args[0] == "sync" && (len(args) == 2 || len(args) == 3 && args[2] == "apply"):
		apply := len(args) == 3
		changes, err := catalog.Store{DB: pool}.Sync(ctx, args[1], media.Store{Dir: cfg.MediaDir}.Save, apply)
		for _, change := range changes {
			fmt.Println(change)
		}
		if err == nil && len(changes) == 0 {
			fmt.Println("nothing to add")
		} else if err == nil && !apply {
			fmt.Println("nothing was changed: read the lines above, then run it again with \"apply\"")
		}
		return err
	case args[0] == "admin" && len(args) == 3:
		return saveAdmin(ctx, staff.Store{Pool: pool}, args[1], args[2])
	}
	return errors.New(usage)
}

// saveAdmin asks for the password, so it never shows in the shell history or process list.
func saveAdmin(ctx context.Context, store staff.Store, email, name string) error {
	fmt.Fprint(os.Stderr, "Password (12 characters or more): ")
	// Reading does not follow the context: let Ctrl-C end the program here.
	signal.Reset(os.Interrupt, syscall.SIGTERM)
	password, err := term.ReadPassword(int(os.Stdin.Fd()))
	fmt.Fprintln(os.Stderr)
	if err != nil {
		return fmt.Errorf("a terminal is needed to type the password: %w", err)
	}
	return store.SaveUser(ctx, email, name, string(password))
}

func serve(ctx context.Context, cfg config.Config, pool *pgxpool.Pool) error {
	passkeys, err := staff.NewPasskeys(cfg.AdminURLs)
	if err != nil {
		return err
	}
	var sender mail.Sender
	if cfg.ResendKey != "" {
		sender = mail.Resend{Key: cfg.ResendKey, From: cfg.EmailFrom}
	}
	services := server.Services{Outbox: mail.NewOutbox(pool, sender), Passkeys: passkeys}
	if cfg.StripeKey != "" {
		services.Payments = payments.NewStripe(cfg.StripeKey, "")
	}
	var worker sync.WaitGroup
	workerCtx, stopWorker := context.WithCancel(ctx)
	defer worker.Wait() // an e-mail being sent is recorded before the program ends
	defer stopWorker()
	worker.Go(func() { services.Outbox.Run(workerCtx) })
	worker.Go(func() { server.OrderStore(cfg, pool, services).WatchRefunds(workerCtx) })

	srv := &http.Server{
		Addr: cfg.Addr, Handler: server.New(cfg, pool, services),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: cfg.HTTPTimeout, WriteTimeout: cfg.HTTPTimeout, IdleTimeout: 2 * time.Minute,
	}
	failed := make(chan error, 1)
	go func() { failed <- srv.ListenAndServe() }()
	slog.Info("listening", "addr", cfg.Addr)
	select {
	case err := <-failed:
		return err
	case <-ctx.Done():
		shutdown, cancel := context.WithTimeout(context.Background(), 15*time.Second)
		defer cancel()
		return srv.Shutdown(shutdown)
	}
}

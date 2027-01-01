package staff

import (
	"context"
	"crypto/rand"
	"errors"
	"os"
	"strings"
	"testing"

	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/db"
)

// The password is checked, then reset before the passkey step is stored.
func TestLoginStartedBeforeAReset(t *testing.T) {
	url := os.Getenv("TEST_DATABASE_URL")
	if url == "" {
		t.Skip("TEST_DATABASE_URL is not set")
	}
	ctx := context.Background()
	check := func(err error) {
		t.Helper()
		if err != nil {
			t.Fatal(err)
		}
	}
	root, err := pgxpool.New(ctx, url)
	check(err)
	name := "nuzo_test_" + strings.ToLower(rand.Text())
	_, err = root.Exec(ctx, "CREATE DATABASE "+name)
	check(err)
	config, err := pgxpool.ParseConfig(url)
	check(err)
	config.ConnConfig.Database = name
	pool, err := pgxpool.NewWithConfig(ctx, config)
	check(err)
	t.Cleanup(func() {
		pool.Close()
		if _, err := root.Exec(ctx, "DROP DATABASE "+name); err != nil {
			t.Errorf("test database not dropped: %v", err)
		}
		root.Close()
	})
	_, err = db.Migrate(ctx, pool)
	check(err)

	store := Store{pool}
	check(store.SaveUser(ctx, "a@example.test", "A", "the former password"))
	user, former, err := store.credential(ctx, "a@example.test")
	check(err)
	check(store.SaveUser(ctx, "a@example.test", "A", "the current password"))
	if _, err := store.createLogin(ctx, user.ID, former, &webauthn.SessionData{}, true); !errors.Is(err, loginExpired) {
		t.Errorf("former password accepted: %v", err)
	}
	_, current, err := store.credential(ctx, "a@example.test")
	check(err)
	_, err = store.createLogin(ctx, user.ID, current, &webauthn.SessionData{}, true)
	check(err)
}

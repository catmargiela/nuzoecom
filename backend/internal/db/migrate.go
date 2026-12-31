// Package db connects to Postgres and applies the embedded migrations.
package db

import (
	"context"
	"embed"
	"errors"
	"fmt"
	"io/fs"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed migrations/*.sql
var migrations embed.FS

// baseline is the schema Drizzle created for the storefront. On a database where the
// storefront already runs it is recorded as applied without being executed.
const baseline = "0001_storefront_baseline.sql"

// migrationLock is an arbitrary key: two servers starting together migrate one at a time.
const migrationLock = 7_201_536

// Migrate applies the missing migrations, all in one transaction, and returns their names.
func Migrate(ctx context.Context, pool *pgxpool.Pool) ([]string, error) {
	files, err := fs.Glob(migrations, "migrations/*.sql")
	if err != nil {
		return nil, err
	}
	var applied []string
	err = pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock($1)`, migrationLock); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS backend_migrations (
			name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return err
		}
		for _, file := range files {
			name := file[len("migrations/"):]
			ran, err := applyOne(ctx, tx, file, name)
			if err != nil {
				return fmt.Errorf("migration %s: %w", name, err)
			}
			if ran {
				applied = append(applied, name)
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}
	return applied, nil
}

func applyOne(ctx context.Context, tx pgx.Tx, file, name string) (bool, error) {
	var done bool
	if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM backend_migrations WHERE name = $1)`, name).Scan(&done); err != nil {
		return false, err
	}
	if done {
		return false, nil
	}
	skip := false
	if name == baseline {
		// auth_tokens comes from the last Drizzle migration (0007).
		var complete bool
		if err := tx.QueryRow(ctx, `SELECT to_regclass('orders') IS NOT NULL, to_regclass('auth_tokens') IS NOT NULL`).Scan(&skip, &complete); err != nil {
			return false, err
		}
		if skip && !complete {
			return false, errors.New("the storefront's own migrations are not all applied: run `bun run db:migrate` in nuzo/ first")
		}
	}
	if !skip {
		script, err := migrations.ReadFile(file)
		if err != nil {
			return false, err
		}
		// Without arguments pgx uses the simple protocol: several statements per file are fine.
		if _, err := tx.Exec(ctx, string(script)); err != nil {
			return false, err
		}
	}
	_, err := tx.Exec(ctx, `INSERT INTO backend_migrations (name) VALUES ($1)`, name)
	return !skip, err
}

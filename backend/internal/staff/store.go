package staff

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

// SessionLifetime is a hard limit: activity does not extend it.
const SessionLifetime = 12 * time.Hour

type User struct {
	ID    string `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
	Access
}

// userColumns of staff_users "u" are read into fields.
const userColumns = `u.id, u.email, u.name, u.owner, u.permissions`

func (u *User) fields() []any { return []any{&u.ID, &u.Email, &u.Name, &u.Owner, &u.Permissions} }

type Store struct{ Pool *pgxpool.Pool }

func normaliseEmail(email string) string { return strings.ToLower(strings.TrimSpace(email)) }

// SaveUser, for the command line, creates an owner or resets an account and makes it one: new name and password, sessions ended, passkey
// and failed attempts forgotten. The next sign-in then creates a new passkey.
func (s Store) SaveUser(ctx context.Context, email, name, password string) error {
	email = normaliseEmail(email)
	if !strings.Contains(email, "@") || strings.TrimSpace(name) == "" {
		return errors.New("a valid e-mail and a name are required")
	}
	hash, err := HashPassword(password)
	if err != nil {
		return err
	}
	return pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		var id string
		err := tx.QueryRow(ctx, `
			INSERT INTO staff_users (email, name, password_hash, owner) VALUES ($1, $2, $3, true)
			ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, disabled = false, owner = true, permissions = '{}'
			RETURNING id`, email, strings.TrimSpace(name), hash).Scan(&id)
		if err != nil {
			return err
		}
		return forgetAccess(ctx, tx, id, email)
	})
}

// credential returns a nil user when the account does not exist or is disabled.
func (s Store) credential(ctx context.Context, email string) (*User, string, error) {
	var user User
	var hash string
	err := s.Pool.QueryRow(ctx, `SELECT `+userColumns+`, u.password_hash FROM staff_users u WHERE u.email = $1 AND NOT u.disabled`, email).
		Scan(append(user.fields(), &hash)...)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	return &user, hash, nil
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))
	return sum[:]
}

func newToken() (string, error) {
	raw := make([]byte, 32)
	_, err := rand.Read(raw)
	return encoding.EncodeToString(raw), err
}

func createSession(ctx context.Context, tx pgx.Tx, staffID string) (string, error) {
	token, err := newToken()
	if err != nil {
		return "", err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM staff_sessions WHERE expires_at <= now()`); err != nil {
		return "", err
	}
	_, err = tx.Exec(ctx, `INSERT INTO staff_sessions (token_hash, shop_token_hash, staff_id, expires_at) VALUES ($1, $2, $3, $4)`,
		hashToken(token), hashToken(shopToken(token)), staffID, time.Now().Add(SessionLifetime))
	return token, err
}

// sessionUser returns nil when the token is unknown, expired or its account disabled.
func (s Store) sessionUser(ctx context.Context, token string) (*User, error) {
	var user User
	err := s.Pool.QueryRow(ctx, `
		SELECT `+userColumns+` FROM staff_sessions s JOIN staff_users u ON u.id = s.staff_id
		WHERE s.token_hash = $1 AND s.expires_at > now() AND NOT u.disabled`, hashToken(token)).
		Scan(user.fields()...)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}

func (s Store) deleteSession(ctx context.Context, token string) error {
	_, err := s.Pool.Exec(ctx, `DELETE FROM staff_sessions WHERE token_hash = $1`, hashToken(token))
	return err
}

// claimAttempt counts one use of key and says whether it stays under max per hour.
// The upsert holds the row lock, so parallel requests cannot slip past.
func (s Store) claimAttempt(ctx context.Context, key string, max int) (bool, error) {
	tag, err := s.Pool.Exec(ctx, `
		INSERT INTO rate_limits (key, window_start, count) VALUES ($1, now(), 1)
		ON CONFLICT (key) DO UPDATE SET
			count = CASE WHEN rate_limits.window_start < now() - interval '1 hour' THEN 1 ELSE rate_limits.count + 1 END,
			window_start = CASE WHEN rate_limits.window_start < now() - interval '1 hour' THEN now() ELSE rate_limits.window_start END
		WHERE rate_limits.window_start < now() - interval '1 hour' OR rate_limits.count < $2`, key, max)
	return tag.RowsAffected() > 0, err
}

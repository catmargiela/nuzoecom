package staff

import (
	"context"
	"crypto/rand"
	"errors"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/web"
)

// Member is an account as the team page shows it.
type Member struct {
	User
	Disabled   bool       `json:"disabled"`
	HasPasskey bool       `json:"hasPasskey"`
	LastSignIn *time.Time `json:"lastSignIn"`
	CreatedAt  time.Time  `json:"createdAt"`
}

const maxName = 80

// Actor is whoever makes a change to the team, with the session they make it from.
type Actor struct {
	User
	Session string
}

// The same plain addresses as on the storefront, where staff can sign in too.
var emailPattern = regexp.MustCompile(`^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$`)

var (
	wrongPassword = web.Invalid(map[string]string{"password": "Mot de passe incorrect."})
	noMember      = web.NotFound("Ce compte n’existe pas.")
	ownAccount    = web.Conflict("Vous ne pouvez pas faire cela sur votre propre compte.")
)

// initialPassword is shown once, to whoever creates or resets an account: 100 random bits.
func initialPassword() string {
	text := rand.Text()
	return strings.Join([]string{text[:5], text[5:10], text[10:15], text[15:20]}, "-")
}

func (s Store) Team(ctx context.Context) ([]Member, error) {
	rows, err := s.Pool.Query(ctx, `
		SELECT `+userColumns+`, u.disabled, count(p.id) > 0, max(p.last_used_at), u.created_at
		FROM staff_users u LEFT JOIN staff_passkeys p ON p.staff_id = u.id
		GROUP BY u.id ORDER BY u.disabled, NOT u.owner, lower(u.name), u.email`)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(row pgx.CollectableRow) (Member, error) {
		var m Member
		err := row.Scan(append(m.fields(), &m.Disabled, &m.HasPasskey, &m.LastSignIn, &m.CreatedAt)...)
		return m, err
	})
}

// confirm asks again for the password of the person at work: an open session is not enough to
// hand out access or take it away. It returns the hash that matched, for asActor.
func (s Store) confirm(ctx context.Context, actor Actor, password string) (string, error) {
	allowed, err := s.claimAttempt(ctx, "staff-confirm:"+actor.ID, maxPerAccountAndIP)
	if err != nil {
		return "", err
	}
	if !allowed {
		return "", &web.Error{Status: 429, Code: "too_many_attempts", Message: "Trop de tentatives. Réessayez dans une heure."}
	}
	_, hash, err := s.credential(ctx, actor.Email)
	if err != nil {
		return "", err
	}
	if len(password) > passwordMax*4 {
		return "", wrongPassword
	}
	valid, err := verifyQueued(ctx, password, hash)
	if err != nil {
		return "", err
	}
	if !valid {
		return "", wrongPassword
	}
	_, err = s.Pool.Exec(ctx, `DELETE FROM rate_limits WHERE key = $1`, "staff-confirm:"+actor.ID)
	return hash, err
}

// asActor runs a change to the team one at a time, and only if the person making it still has
// the session and the password (confirmed) they had: two people disabling each other at once
// cannot both succeed, and a change under way cannot undo the reset of its author.
func (s Store) asActor(ctx context.Context, actor Actor, confirmed string, change func(tx pgx.Tx) error) error {
	return pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT id FROM staff_users ORDER BY id FOR UPDATE`); err != nil {
			return err
		}
		var active bool
		err := tx.QueryRow(ctx, `
			SELECT NOT disabled AND password_hash = $2
				AND EXISTS (SELECT 1 FROM staff_sessions WHERE token_hash = $3 AND staff_id = $1 AND expires_at > now())
			FROM staff_users WHERE id = $1`, actor.ID, confirmed, hashToken(actor.Session)).Scan(&active)
		if err != nil {
			return err
		}
		if !active {
			return unauthorized
		}
		return change(tx)
	})
}

// asOwner is asActor for what only an owner may do. Nobody changes their own access, so the
// owner making a change remains one: the shop always has at least one.
func (s Store) asOwner(ctx context.Context, actor Actor, confirmed string, change func(tx pgx.Tx) error) error {
	return s.asActor(ctx, actor, confirmed, func(tx pgx.Tx) error {
		var owner bool
		if err := tx.QueryRow(ctx, `SELECT owner FROM staff_users WHERE id = $1`, actor.ID).Scan(&owner); err != nil {
			return err
		}
		if !owner {
			return forbidden
		}
		return change(tx)
	})
}

// Invite creates an account and returns its first password.
func (s Store) Invite(ctx context.Context, actor Actor, email, name string, access Access, password string) (string, error) {
	email, name = normaliseEmail(email), strings.TrimSpace(name)
	fields := map[string]string{}
	if len(email) > 254 || !emailPattern.MatchString(email) {
		fields["email"] = "Indiquez une adresse e-mail valide."
	}
	if name == "" || utf8.RuneCountInString(name) > maxName {
		fields["name"] = "Indiquez un nom de 80 caractères au plus."
	}
	access, problem := access.checked()
	if problem != "" {
		fields["permissions"] = problem
	}
	if len(fields) > 0 {
		return "", web.Invalid(fields)
	}
	confirmed, err := s.confirm(ctx, actor, password)
	if err != nil {
		return "", err
	}
	first := initialPassword()
	hash, err := hashQueued(ctx, first)
	if err != nil {
		return "", err
	}
	return first, s.asOwner(ctx, actor, confirmed, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `INSERT INTO staff_users (email, name, password_hash, owner, permissions) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (email) DO NOTHING`,
			email, name, hash, access.Owner, access.Permissions)
		if err == nil && tag.RowsAffected() == 0 {
			return web.Invalid(map[string]string{"email": "Cette adresse a déjà un compte."})
		}
		return err
	})
}

// Reset gives a new first password, ends the sessions and forgets the passkey: for someone
// who lost their device or their password.
func (s Store) Reset(ctx context.Context, actor Actor, id, password string) (string, error) {
	if id == actor.ID {
		return "", ownAccount
	}
	confirmed, err := s.confirm(ctx, actor, password)
	if err != nil {
		return "", err
	}
	first := initialPassword()
	hash, err := hashQueued(ctx, first)
	if err != nil {
		return "", err
	}
	return first, s.asOwner(ctx, actor, confirmed, func(tx pgx.Tx) error {
		var email string
		err := tx.QueryRow(ctx, `UPDATE staff_users SET password_hash = $2 WHERE id = $1 AND NOT disabled RETURNING email`, id, hash).Scan(&email)
		if errors.Is(err, pgx.ErrNoRows) {
			return noMember
		}
		if err != nil {
			return err
		}
		return forgetAccess(ctx, tx, id, email)
	})
}

// SetDisabled closes an account at once, or opens it again with the same password and passkey.
func (s Store) SetDisabled(ctx context.Context, actor Actor, id string, disabled bool, password string) error {
	if id == actor.ID {
		return ownAccount
	}
	confirmed, err := s.confirm(ctx, actor, password)
	if err != nil {
		return err
	}
	return s.asOwner(ctx, actor, confirmed, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE staff_users SET disabled = $2 WHERE id = $1`, id, disabled)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return noMember
		}
		return endSignIns(ctx, tx, id, "")
	})
}

// SetAccess changes what an account may do, from its next request on.
func (s Store) SetAccess(ctx context.Context, actor Actor, id string, access Access, password string) error {
	if id == actor.ID {
		return ownAccount
	}
	access, problem := access.checked()
	if problem != "" {
		return web.Invalid(map[string]string{"permissions": problem})
	}
	confirmed, err := s.confirm(ctx, actor, password)
	if err != nil {
		return err
	}
	return s.asOwner(ctx, actor, confirmed, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE staff_users SET owner = $2, permissions = $3 WHERE id = $1`, id, access.Owner, access.Permissions)
		if err == nil && tag.RowsAffected() == 0 {
			return noMember
		}
		return err
	})
}

// ChangePassword keeps the passkey and the session it is asked from; the others end.
func (s Store) ChangePassword(ctx context.Context, actor Actor, current, next string) error {
	if !allowedLength(next) {
		return web.Invalid(map[string]string{"next": "Choisissez entre 12 et 200 caractères."})
	}
	confirmed, err := s.confirm(ctx, actor, current)
	if err != nil {
		return err
	}
	hash, err := hashQueued(ctx, next)
	if err != nil {
		return err
	}
	return s.asActor(ctx, actor, confirmed, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `UPDATE staff_users SET password_hash = $2 WHERE id = $1`, actor.ID, hash); err != nil {
			return err
		}
		return endSignIns(ctx, tx, actor.ID, actor.Session)
	})
}

// endSignIns ends the sessions of an account, but the one given, and the sign-ins under way.
func endSignIns(ctx context.Context, tx pgx.Tx, id, keep string) error {
	if _, err := tx.Exec(ctx, `DELETE FROM staff_sessions WHERE staff_id = $1 AND token_hash <> $2`, id, hashToken(keep)); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `DELETE FROM staff_logins WHERE staff_id = $1`, id)
	return err
}

// forgetAccess ends the sessions and forgets the passkey and the failed attempts: the next
// sign-in creates a new passkey.
func forgetAccess(ctx context.Context, tx pgx.Tx, id, email string) error {
	if err := endSignIns(ctx, tx, id, ""); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM staff_passkeys WHERE staff_id = $1`, id); err != nil {
		return err
	}
	_, err := tx.Exec(ctx, `DELETE FROM rate_limits WHERE key IN ($1, $2) OR starts_with(key, $1 || ':')`, "staff:"+email, "staff-confirm:"+id)
	return err
}

package staff

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"time"

	"github.com/go-webauthn/webauthn/protocol"
	"github.com/go-webauthn/webauthn/webauthn"
	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/web"
)

// loginLifetime is the time left to use the passkey once the password is accepted.
const loginLifetime = 5 * time.Minute

// NewPasskeys accepts passkeys from these addresses of the back office. They belong to the
// host name of the first one: changing it makes the existing passkeys useless.
func NewPasskeys(origins []string) (*webauthn.WebAuthn, error) {
	if len(origins) == 0 {
		return nil, errors.New("the back office needs an address")
	}
	first, err := url.Parse(origins[0])
	if err != nil {
		return nil, err
	}
	return webauthn.New(&webauthn.Config{
		RPID: first.Hostname(), RPDisplayName: "NUZO Administration", RPOrigins: origins,
		AuthenticatorSelection: protocol.AuthenticatorSelection{
			ResidentKey: protocol.ResidentKeyRequirementPreferred,
			// The device checks a fingerprint, a face or a code: having it in hand is not enough.
			UserVerification: protocol.VerificationRequired,
		},
	})
}

// account is a staff member as the passkey library sees them.
type account struct {
	User
	credentials []webauthn.Credential
}

func (a account) WebAuthnID() []byte                         { return []byte(a.ID) }
func (a account) WebAuthnName() string                       { return a.Email }
func (a account) WebAuthnDisplayName() string                { return a.Name }
func (a account) WebAuthnCredentials() []webauthn.Credential { return a.credentials }

// passkeyStep tells the interface to create the account's first passkey or to use it.
type passkeyStep struct {
	Passkey string `json:"passkey"`
	Options any    `json:"options"`
}

// begin prepares the passkey step of an account whose password matched hash.
func (h Handler) begin(ctx context.Context, user User, hash string) (passkeyStep, string, error) {
	credentials, err := credentialsOf(ctx, h.Store.Pool, user.ID)
	if err != nil {
		return passkeyStep{}, "", err
	}
	who := account{user, credentials}
	if len(credentials) == 0 {
		creation, ceremony, err := h.Passkeys.BeginRegistration(who)
		if err != nil {
			return passkeyStep{}, "", err
		}
		token, err := h.Store.createLogin(ctx, user.ID, hash, ceremony, true)
		return passkeyStep{"create", creation.Response}, token, err
	}
	assertion, ceremony, err := h.Passkeys.BeginLogin(who, webauthn.WithUserVerification(protocol.VerificationRequired))
	if err != nil {
		return passkeyStep{}, "", err
	}
	token, err := h.Store.createLogin(ctx, user.ID, hash, ceremony, false)
	return passkeyStep{"get", assertion.Response}, token, err
}

var (
	loginExpired = &web.Error{Status: http.StatusUnauthorized, Code: "login_expired", Message: "Le délai est dépassé. Saisissez à nouveau votre mot de passe."}
	badPasskey   = &web.Error{Status: http.StatusUnauthorized, Code: "bad_passkey", Message: "Cette passkey n’est pas acceptée. Saisissez à nouveau votre mot de passe."}
)

// FinishLogin checks the passkey and opens the session.
func (h Handler) FinishLogin(w http.ResponseWriter, r *http.Request) error {
	answer, err := web.ReadJSON[json.RawMessage](w, r)
	if err != nil {
		return err
	}
	cookie, err := r.Cookie(h.cookieName(loginCookie))
	if err != nil {
		return loginExpired
	}
	user, token, err := h.finish(r.Context(), cookie.Value, answer)
	if err != nil {
		return err
	}
	http.SetCookie(w, h.cookie(loginCookie, "", -1))
	http.SetCookie(w, h.cookie(sessionCookie, token, int(SessionLifetime/time.Second)))
	h.setShopCookie(w, shopToken(token), int(SessionLifetime/time.Second))
	web.WriteJSON(w, http.StatusOK, user)
	return nil
}

func (h Handler) finish(ctx context.Context, loginToken string, answer []byte) (*User, string, error) {
	var user *User
	var token string
	var refused error
	err := pgx.BeginFunc(ctx, h.Store.Pool, func(tx pgx.Tx) error {
		login, err := takeLogin(ctx, tx, loginToken)
		if err != nil {
			return err
		}
		if login == nil {
			refused = loginExpired
			return nil
		}
		credential, err := h.check(ctx, tx, *login, answer)
		if err != nil {
			// The transaction still ends normally: a sign-in is used up by its first answer.
			var protocolError *protocol.Error
			if errors.As(err, &protocolError) {
				slog.Warn("passkey refused", "staff", login.user.ID, "reason", protocolError.Type, "details", protocolError.Details)
				refused = badPasskey
				return nil
			}
			return err
		}
		if err := saveCredential(ctx, tx, login.user.ID, credential); err != nil {
			return err
		}
		user = &login.user
		token, err = createSession(ctx, tx, login.user.ID)
		return err
	})
	if err == nil {
		err = refused
	}
	return user, token, err
}

// check returns the passkey as it must be stored from now on.
func (h Handler) check(ctx context.Context, tx pgx.Tx, login login, answer []byte) (*webauthn.Credential, error) {
	credentials, err := credentialsOf(ctx, tx, login.user.ID)
	if err != nil {
		return nil, err
	}
	who := account{login.user, credentials}
	if login.registering {
		// Two sign-ins at once must not both add a first passkey.
		if len(credentials) > 0 {
			return nil, protocol.ErrBadRequest.WithDetails("the account already has a passkey")
		}
		parsed, err := protocol.ParseCredentialCreationResponseBytes(answer)
		if err != nil {
			return nil, err
		}
		return h.Passkeys.CreateCredential(who, login.ceremony, parsed)
	}
	parsed, err := protocol.ParseCredentialRequestResponseBytes(answer)
	if err != nil {
		return nil, err
	}
	credential, err := h.Passkeys.ValidateLogin(who, login.ceremony, parsed)
	if err == nil && credential.Authenticator.CloneWarning {
		return nil, protocol.ErrBadRequest.WithDetails("the signature counter went backwards")
	}
	return credential, err
}

type login struct {
	user        User
	ceremony    webauthn.SessionData
	registering bool
}

// createLogin stores nothing if the password was reset since hash was read: whoever knew the
// former one must not get to create the new passkey.
func (s Store) createLogin(ctx context.Context, staffID, hash string, ceremony *webauthn.SessionData, registering bool) (string, error) {
	token, err := newToken()
	if err != nil {
		return "", err
	}
	if _, err := s.Pool.Exec(ctx, `DELETE FROM staff_logins WHERE expires_at <= now()`); err != nil {
		return "", err
	}
	tag, err := s.Pool.Exec(ctx, `
		INSERT INTO staff_logins (token_hash, staff_id, ceremony, registering, expires_at)
		SELECT $1, id, $3, $4, $5 FROM staff_users WHERE id = $2 AND password_hash = $6 AND NOT disabled FOR SHARE`,
		hashToken(token), staffID, ceremony, registering, time.Now().Add(loginLifetime), hash)
	if err == nil && tag.RowsAffected() == 0 {
		return "", loginExpired
	}
	return token, err
}

// takeLogin uses up a sign-in, or returns nil. The account stays locked until the
// transaction ends, so that a password reset cannot slip in between.
func takeLogin(ctx context.Context, tx pgx.Tx, token string) (*login, error) {
	var l login
	err := tx.QueryRow(ctx, `
		SELECT u.id, u.email, u.name FROM staff_users u
		WHERE u.id = (SELECT staff_id FROM staff_logins WHERE token_hash = $1) AND NOT u.disabled FOR UPDATE`, hashToken(token)).
		Scan(&l.user.ID, &l.user.Email, &l.user.Name)
	if err == nil {
		err = tx.QueryRow(ctx, `DELETE FROM staff_logins WHERE token_hash = $1 AND expires_at > now() RETURNING ceremony, registering`, hashToken(token)).
			Scan(&l.ceremony, &l.registering)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return &l, err
}

// exchangeLogin uses up a sign-in and returns its account, or nil. The password hash is read
// before: if a reset comes in between, the sign-in is gone or createLogin refuses that hash.
func (s Store) exchangeLogin(ctx context.Context, token string) (*User, string, error) {
	var user User
	var hash string
	err := s.Pool.QueryRow(ctx, `
		SELECT u.id, u.email, u.name, u.password_hash FROM staff_logins l JOIN staff_users u ON u.id = l.staff_id
		WHERE l.token_hash = $1 AND l.expires_at > now() AND NOT u.disabled`, hashToken(token)).
		Scan(&user.ID, &user.Email, &user.Name, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, "", nil
	}
	if err != nil {
		return nil, "", err
	}
	tag, err := s.Pool.Exec(ctx, `DELETE FROM staff_logins WHERE token_hash = $1`, hashToken(token))
	if err != nil || tag.RowsAffected() == 0 {
		return nil, "", err
	}
	return &user, hash, nil
}

type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

func credentialsOf(ctx context.Context, db querier, staffID string) ([]webauthn.Credential, error) {
	rows, err := db.Query(ctx, `SELECT credential FROM staff_passkeys WHERE staff_id = $1 ORDER BY created_at`, staffID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowTo[webauthn.Credential])
}

// saveCredential adds the passkey or updates its signature counter.
func saveCredential(ctx context.Context, tx pgx.Tx, staffID string, credential *webauthn.Credential) error {
	tag, err := tx.Exec(ctx, `
		INSERT INTO staff_passkeys (id, staff_id, credential, last_used_at) VALUES ($1, $2, $3, now())
		ON CONFLICT (id) DO UPDATE SET credential = excluded.credential, last_used_at = now() WHERE staff_passkeys.staff_id = excluded.staff_id`,
		credential.ID, staffID, credential)
	if err == nil && tag.RowsAffected() != 1 {
		return fmt.Errorf("passkey of staff %s belongs to another account", staffID)
	}
	return err
}

// Package support answers the messages customers send from their account.
package support

import (
	"context"
	"net/url"
	"slices"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/mail"
	"nuzo/backend/internal/web"
)

type Store struct {
	Pool   *pgxpool.Pool
	Outbox *mail.Outbox
	// SiteURL is the storefront's origin, for the link in the e-mail; may be empty.
	SiteURL string
}

type Message struct {
	ID           string     `json:"id" db:"id"`
	AccountEmail string     `json:"accountEmail" db:"account_email"`
	Name         string     `json:"name" db:"name"`
	OrderNumber  *int       `json:"orderNumber" db:"order_number"`
	OrderID      *string    `json:"orderId" db:"order_id"`
	Subject      string     `json:"subject" db:"subject"`
	Message      string     `json:"message" db:"message"`
	Status       string     `json:"status" db:"status"`
	Reply        *string    `json:"reply" db:"reply"`
	RepliedAt    *time.Time `json:"repliedAt" db:"replied_at"`
	CreatedAt    time.Time  `json:"createdAt" db:"created_at"`
}

const (
	minReply = 2
	maxReply = 4000
)

var (
	statuses    = []string{"", "open", "answered", "closed"}
	errNotFound = web.NotFound("Ce message n’existe pas.")
)

const messages = `
	SELECT s.id, s.account_email, s.order_number, o.id AS order_id, s.subject, s.message, s.status::text AS status, s.reply, s.replied_at, s.created_at,
	       coalesce(nullif(trim(concat_ws(' ', c.first_name, c.last_name)), ''), '') AS name
	FROM support_requests s LEFT JOIN customers c ON c.email = s.account_email LEFT JOIN orders o ON o.number = s.order_number`

func (s Store) List(ctx context.Context, status, search string, page web.Page) (web.List[Message], error) {
	list := web.List[Message]{}
	if !slices.Contains(statuses, status) {
		return list, web.BadRequest("Statut inconnu.")
	}
	const where = ` WHERE ($1 = '' OR s.status::text = $1) AND (s.account_email ILIKE $2 OR s.subject ILIKE $2 OR s.message ILIKE $2)`
	pattern := web.LikePattern(search)
	if err := s.Pool.QueryRow(ctx, `SELECT count(*) FROM support_requests s`+where, status, pattern).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.Pool.Query(ctx, messages+where+` ORDER BY s.created_at DESC, s.id LIMIT $3 OFFSET $4`, status, pattern, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Message])
	return list, err
}

func (s Store) Get(ctx context.Context, id string) (Message, error) {
	rows, err := s.Pool.Query(ctx, messages+` WHERE s.id = $1`, id)
	if err != nil {
		return Message{}, err
	}
	found, err := pgx.CollectRows(rows, pgx.RowToStructByName[Message])
	if err != nil {
		return Message{}, err
	}
	if len(found) == 0 {
		return Message{}, errNotFound
	}
	return found[0], nil
}

// Reply shows the answer in the customer's account and sends it by e-mail. A message gets
// one answer: it is never silently replaced, nor sent twice.
func (s Store) Reply(ctx context.Context, id, reply string) error {
	reply = strings.TrimSpace(reply)
	if size := len([]rune(reply)); size < minReply || size > maxReply {
		return web.Invalid(map[string]string{"reply": "Écrivez une réponse de 4000 caractères au plus."})
	}
	message, err := s.Get(ctx, id)
	if err != nil {
		return err
	}
	err = pgx.BeginFunc(ctx, s.Pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `UPDATE support_requests SET reply = $2, replied_at = now(), status = 'answered' WHERE id = $1 AND reply IS NULL AND status = 'open'`, id, reply)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return web.Conflict("Ce message a déjà une réponse ou est clos. Rechargez la page.")
		}
		// Not tied to the order: the outbox keeps one e-mail of each kind per order, and a
		// customer may write several times about the same one.
		shopAddress, err := mail.ShopAddress(ctx, tx)
		if err != nil {
			return err
		}
		return mail.Queue(ctx, tx, mail.SupportReply, nil, s.email(message, reply, shopAddress))
	})
	if err == nil {
		s.Outbox.Wake()
	}
	return err
}

func (s Store) email(message Message, reply, shopAddress string) mail.Message {
	lines := []string{strings.TrimSpace("Bonjour "+message.Name) + ",", "", reply, ""}
	if link, err := url.JoinPath(s.SiteURL, "compte", "contact"); err == nil && s.SiteURL != "" {
		lines = append(lines, "Retrouvez cet échange dans votre espace : "+link, "")
	}
	lines = append(lines, "À très vite,", "L’équipe NUZO", shopAddress, "", "Votre message :", message.Message)
	return mail.Message{To: message.AccountEmail, Subject: "NUZO · Réponse à votre message : " + message.Subject, Body: strings.Join(lines, "\n")}
}

// SetClosed closes a message, or puts it back as it was.
func (s Store) SetClosed(ctx context.Context, id string, closed bool) error {
	tag, err := s.Pool.Exec(ctx, `
		UPDATE support_requests SET status = CASE WHEN $2 THEN 'closed' WHEN status <> 'closed' THEN status::text WHEN reply IS NULL THEN 'open' ELSE 'answered' END::support_status
		WHERE id = $1`, id, closed)
	if err == nil && tag.RowsAffected() == 0 {
		return errNotFound
	}
	return err
}

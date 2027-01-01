// Package settings holds what the shop's owner can change without a deployment.
// The storefront reads the same row (nuzo/lib/settings/live.ts).
package settings

import (
	"context"
	"net/http"
	"net/mail"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"nuzo/backend/internal/web"
)

const (
	maxCents            = 100_000
	maxDeliveryDays     = 30 // the terms of sale let the customer cancel after that
	maxAnnouncements    = 6
	maxAnnouncementSize = 80
)

// contactAddress is stricter than net/mail, which takes "contact@nuzo": every customer's
// answer and every new order go to this mailbox.
var contactAddress = regexp.MustCompile(`^[a-z0-9._%+-]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$`)

type Input struct {
	ContactEmail  string `json:"contactEmail" db:"contact_email"`
	ShippingCents int    `json:"shippingCents" db:"shipping_cents"`
	// FreeShippingFromCents is nil when shipping is always charged.
	FreeShippingFromCents *int     `json:"freeShippingFromCents" db:"free_shipping_from_cents"`
	DeliveryMinDays       int      `json:"deliveryMinDays" db:"delivery_min_days"`
	DeliveryMaxDays       int      `json:"deliveryMaxDays" db:"delivery_max_days"`
	Announcements         []string `json:"announcements" db:"announcements"`
	// Version is the one the form was opened with.
	Version int `json:"version" db:"version"`
}

type Settings struct {
	Input
	UpdatedAt time.Time `json:"updatedAt" db:"updated_at"`
}

type Handler struct{ Pool *pgxpool.Pool }

// AdminRoutes must be mounted behind staff.Handler.Require.
func (h Handler) AdminRoutes(mux *http.ServeMux) {
	mux.Handle("GET /api/admin/settings", web.Handler(h.get))
	mux.Handle("PUT /api/admin/settings", web.Handler(h.put))
}

const columns = `contact_email, shipping_cents, free_shipping_from_cents, delivery_min_days, delivery_max_days, announcements, version, updated_at`

func (h Handler) get(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.Pool.Query(r.Context(), `SELECT `+columns+` FROM shop_settings`)
	if err != nil {
		return err
	}
	saved, err := pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Settings])
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, saved)
	return nil
}

func (h Handler) put(w http.ResponseWriter, r *http.Request) error {
	input, err := web.ReadJSON[Input](w, r)
	if err != nil {
		return err
	}
	saved, err := h.save(r.Context(), input)
	if err != nil {
		return err
	}
	web.WriteJSON(w, http.StatusOK, saved)
	return nil
}

func (h Handler) save(ctx context.Context, input Input) (Settings, error) {
	in, err := valid(input)
	if err != nil {
		return Settings{}, err
	}
	rows, err := h.Pool.Query(ctx, `
		UPDATE shop_settings SET contact_email = $1, shipping_cents = $2, free_shipping_from_cents = $3, delivery_min_days = $4,
			delivery_max_days = $5, announcements = $6, version = version + 1, updated_at = now()
		WHERE version = $7 RETURNING `+columns,
		in.ContactEmail, in.ShippingCents, in.FreeShippingFromCents, in.DeliveryMinDays, in.DeliveryMaxDays, in.Announcements, in.Version)
	if err != nil {
		return Settings{}, err
	}
	saved, err := pgx.CollectRows(rows, pgx.RowToStructByName[Settings])
	if err != nil {
		return Settings{}, err
	}
	if len(saved) == 0 {
		return Settings{}, web.Conflict("Les réglages ont été modifiés entre-temps. Rechargez la page.")
	}
	return saved[0], nil
}

// valid returns the input cleaned, or a message per field.
func valid(in Input) (Input, error) {
	fields := map[string]string{}
	in.ContactEmail = strings.ToLower(strings.TrimSpace(in.ContactEmail))
	if address, err := mail.ParseAddress(in.ContactEmail); err != nil || address.Address != in.ContactEmail || !contactAddress.MatchString(in.ContactEmail) || len(in.ContactEmail) > 254 {
		fields["contactEmail"] = "Saisissez une adresse e-mail valide."
	}
	if in.ShippingCents < 0 || in.ShippingCents > maxCents {
		fields["shippingCents"] = "Saisissez un montant entre 0 et 1 000 €."
	}
	if from := in.FreeShippingFromCents; from != nil && (*from <= 0 || *from > maxCents) {
		fields["freeShippingFromCents"] = "Saisissez un montant entre 0,01 et 1 000 €, ou laissez vide."
	}
	if in.DeliveryMinDays < 1 || in.DeliveryMinDays > maxDeliveryDays {
		fields["deliveryMinDays"] = "Saisissez un délai de 1 à 30 jours."
	}
	if in.DeliveryMaxDays < in.DeliveryMinDays || in.DeliveryMaxDays > maxDeliveryDays {
		fields["deliveryMaxDays"] = "Saisissez un délai de 30 jours au plus, sans être sous le minimum."
	}
	announcements := []string{}
	for _, message := range in.Announcements {
		message = strings.Join(strings.Fields(message), " ")
		if message == "" {
			continue
		}
		if len([]rune(message)) > maxAnnouncementSize {
			fields["announcements"] = "80 caractères au maximum par message."
		}
		announcements = append(announcements, message)
	}
	if len(announcements) > maxAnnouncements {
		fields["announcements"] = "6 messages au maximum."
	}
	in.Announcements = announcements
	if len(fields) > 0 {
		return in, web.Invalid(fields)
	}
	return in, nil
}

// Package discounts manages the codes customers type when they order. The storefront
// checks and applies them (nuzo/lib/discounts); here they are only described.
package discounts

import (
	"regexp"
	"strings"
	"time"

	"nuzo/backend/internal/web"
)

const (
	percentage   = "percentage"
	fixedAmount  = "fixed_amount"
	freeShipping = "free_shipping"

	maxCents = 1_000_000
	maxUses  = 1_000_000
)

type Input struct {
	Code string `json:"code" db:"code"`
	Kind string `json:"kind" db:"kind"`
	// Value is a percentage or cents, and 0 for free shipping.
	Value            int        `json:"value" db:"value"`
	MinSubtotalCents *int       `json:"minSubtotalCents" db:"min_subtotal_cents"`
	UsageLimit       *int       `json:"usageLimit" db:"usage_limit"`
	OncePerCustomer  bool       `json:"oncePerCustomer" db:"once_per_customer"`
	Enabled          bool       `json:"enabled" db:"enabled"`
	StartsAt         time.Time  `json:"startsAt" db:"starts_at"`
	EndsAt           *time.Time `json:"endsAt" db:"ends_at"`
	// Version is the one the form was opened with; unused on creation.
	Version int `json:"version" db:"version"`
}

type Discount struct {
	ID string `json:"id" db:"id"`
	Input
	// Status is active, scheduled, expired, used_up or disabled.
	Status string `json:"status" db:"status"`
	// UsedCount and SalesCents leave out cancelled orders.
	UsedCount  int       `json:"usedCount" db:"used_count"`
	SalesCents int       `json:"salesCents" db:"sales_cents"`
	CreatedAt  time.Time `json:"createdAt" db:"created_at"`
}

var codePattern = regexp.MustCompile(`^[A-Z0-9][A-Z0-9_-]{2,39}$`)

func outside(value *int, most int) bool { return value != nil && (*value < 1 || *value > most) }

// valid returns the input cleaned, or a message per field.
func valid(in Input) (Input, error) {
	fields := map[string]string{}
	in.Code = strings.ToUpper(strings.TrimSpace(in.Code))
	if !codePattern.MatchString(in.Code) {
		fields["code"] = "De 3 à 40 lettres sans accent, chiffres ou tirets, sans espace."
	}
	switch in.Kind {
	case percentage:
		if in.Value < 1 || in.Value > 100 {
			fields["value"] = "Saisissez un pourcentage entier de 1 à 100."
		}
	case fixedAmount:
		if in.Value < 1 || in.Value > maxCents {
			fields["value"] = "Saisissez un montant entre 0,01 et 10 000 €."
		}
	case freeShipping:
		in.Value = 0
	default:
		fields["kind"] = "Choisissez un type de réduction."
	}
	if outside(in.MinSubtotalCents, maxCents) {
		fields["minSubtotalCents"] = "Saisissez un montant entre 0,01 et 10 000 €."
	}
	if outside(in.UsageLimit, maxUses) {
		fields["usageLimit"] = "Saisissez un nombre entier, 1 au minimum."
	}
	if in.StartsAt.IsZero() {
		fields["startsAt"] = "Indiquez la date de début."
	}
	if in.EndsAt != nil && !in.EndsAt.After(in.StartsAt) {
		fields["endsAt"] = "La fin doit venir après le début."
	}
	if len(fields) > 0 {
		return in, web.Invalid(fields)
	}
	return in, nil
}

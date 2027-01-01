package orders

import (
	"context"
	"strconv"

	"nuzo/backend/internal/csvfile"
)

var exportHeader = []string{
	"Numéro", "Date", "Statut", "Client", "E-mail", "Téléphone", "Adresse", "Complément", "Code postal", "Ville", "Pays",
	"Sous-total (€)", "Réduction (€)", "Code promo", "Livraison (€)", "Total (€)", "Transporteur", "Suivi", "Note interne",
}

func text(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// exportRows reads the newest orders of the filter, as lines of the file.
func (s Store) exportRows(ctx context.Context, filter Filter) ([][]string, error) {
	where, args := filter.where()
	orders, err := collect[Order](ctx, s.Pool, `SELECT `+orderColumns+` FROM orders o`+where+` ORDER BY created_at DESC, id LIMIT $4`, append(args, csvfile.MaxRows)...)
	if err != nil {
		return nil, err
	}
	cell := csvfile.Cell
	rows := make([][]string, len(orders))
	for i, o := range orders {
		date, err := csvfile.Date(o.CreatedAt)
		if err != nil {
			return nil, err
		}
		rows[i] = []string{
			cell(strconv.Itoa(o.Number)), date, cell(labels[o.Status]), cell(o.CustomerName),
			cell(o.Email), csvfile.Phone(text(o.Phone)), cell(o.ShippingLine1), cell(text(o.ShippingLine2)), cell(o.ShippingPostalCode),
			cell(o.ShippingCity), cell(o.ShippingCountry), csvfile.Euros(o.SubtotalCents), csvfile.Euros(o.DiscountCents), cell(text(o.DiscountCode)),
			csvfile.Euros(o.ShippingCents), csvfile.Euros(o.TotalCents), cell(text(o.Carrier)), cell(text(o.TrackingNumber)), cell(text(o.AdminNote)),
		}
	}
	return rows, nil
}

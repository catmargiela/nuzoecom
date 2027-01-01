package orders

import (
	"context"
	"fmt"
	"io"
	"regexp"
	"strconv"
	"strings"
	"time"
)

const maxExportRows = 5000

var exportHeader = []string{
	"Numéro", "Date", "Statut", "Client", "E-mail", "Téléphone", "Adresse", "Complément", "Code postal", "Ville", "Pays",
	"Sous-total (€)", "Réduction (€)", "Code promo", "Livraison (€)", "Total (€)", "Transporteur", "Suivi", "Note interne",
}

// cell quotes a value and defuses what a spreadsheet would run as a formula.
func cell(value string) string {
	if value != "" && strings.ContainsRune("=+-@\t\r", rune(value[0])) {
		value = "'" + value
	}
	return `"` + strings.ReplaceAll(value, `"`, `""`) + `"`
}

var (
	phoneSeparators = strings.NewReplacer(" ", "", ".", "", "(", "", ")", "", "-", "")
	phonePattern    = regexp.MustCompile(`^\+?\d{6,15}$`)
)

// phoneCell writes a strict number as a text formula, so Excel keeps its "+" and zeros.
func phoneCell(phone string) string {
	if compact := phoneSeparators.Replace(phone); phonePattern.MatchString(compact) {
		return `"=""` + compact + `"""`
	}
	return cell(phone)
}

func euros(cents int) string { return fmt.Sprintf("%d,%02d", cents/100, cents%100) }

func text(value *string) string {
	if value == nil {
		return ""
	}
	return *value
}

// exportRows reads the newest orders of the filter, up to maxExportRows.
func (s Store) exportRows(ctx context.Context, filter Filter) ([]Order, error) {
	where, args := filter.where()
	return collect[Order](ctx, s.Pool, `SELECT `+orderColumns+` FROM orders o`+where+` ORDER BY created_at DESC, id LIMIT $4`, append(args, maxExportRows)...)
}

// writeCSV writes a file for Excel in French: semicolons, and a mark announcing UTF-8.
func writeCSV(w io.Writer, orders []Order) error {
	paris, err := time.LoadLocation("Europe/Paris")
	if err != nil {
		return err
	}
	var out strings.Builder
	out.WriteString("\uFEFF")
	line := func(cells []string) { out.WriteString(strings.Join(cells, ";") + "\r\n") }
	header := make([]string, len(exportHeader))
	for i, title := range exportHeader {
		header[i] = cell(title)
	}
	line(header)
	for _, o := range orders {
		line([]string{
			cell(strconv.Itoa(o.Number)), cell(o.CreatedAt.In(paris).Format("02/01/2006 15:04")), cell(labels[o.Status]), cell(o.CustomerName),
			cell(o.Email), phoneCell(text(o.Phone)), cell(o.ShippingLine1), cell(text(o.ShippingLine2)), cell(o.ShippingPostalCode),
			cell(o.ShippingCity), cell(o.ShippingCountry), cell(euros(o.SubtotalCents)), cell(euros(o.DiscountCents)), cell(text(o.DiscountCode)), cell(euros(o.ShippingCents)), cell(euros(o.TotalCents)),
			cell(text(o.Carrier)), cell(text(o.TrackingNumber)), cell(text(o.AdminNote)),
		})
	}
	_, err = io.WriteString(w, out.String())
	return err
}

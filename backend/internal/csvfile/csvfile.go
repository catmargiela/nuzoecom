// Package csvfile writes exports that open directly in Excel in French, and reads them back.
package csvfile

import (
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"
)

// MaxRows caps an export.
const MaxRows = 5000

// Cell quotes a value and defuses what a spreadsheet would run as a formula.
func Cell(value string) string {
	if value != "" && strings.ContainsRune("=+-@\t\r", rune(value[0])) {
		value = "'" + value
	}
	return `"` + strings.ReplaceAll(value, `"`, `""`) + `"`
}

var (
	phoneSeparators = strings.NewReplacer(" ", "", ".", "", "(", "", ")", "", "-", "")
	phonePattern    = regexp.MustCompile(`^\+?\d{6,15}$`)
)

// Phone writes a strict number as a text formula, so Excel keeps its "+" and zeros.
func Phone(phone string) string {
	if compact := phoneSeparators.Replace(phone); phonePattern.MatchString(compact) {
		return `"=""` + compact + `"""`
	}
	return Cell(phone)
}

var numericCode = regexp.MustCompile(`^\d+([eE.,/:-]\d+)*$`)

// Code writes a SKU or a barcode: as a text formula when Excel would take it for a number or a date.
func Code(code string) string {
	if numericCode.MatchString(code) {
		return `"=""` + code + `"""`
	}
	return Cell(code)
}

// Int is a plain number, even negative.
func Int(value int) string { return fmt.Sprintf(`"%d"`, value) }

func Euros(cents int) string { return Cell(fmt.Sprintf("%d,%02d", cents/100, cents%100)) }

// Date is in Paris time.
func Date(at time.Time) (string, error) {
	paris, err := time.LoadLocation("Europe/Paris")
	if err != nil {
		return "", err
	}
	return Cell(at.In(paris).Format("02/01/2006 15:04")), nil
}

// Send answers with a file: semicolons, and a mark announcing UTF-8. The cells of rows are
// already written by the functions above.
func Send(w http.ResponseWriter, name string, header []string, rows [][]string) error {
	var out strings.Builder
	out.WriteString("\uFEFF")
	line := func(cells []string) { out.WriteString(strings.Join(cells, ";") + "\r\n") }
	titles := make([]string, len(header))
	for i, title := range header {
		titles[i] = Cell(title)
	}
	line(titles)
	for _, row := range rows {
		line(row)
	}
	w.Header().Set("Content-Type", "text/csv; charset=utf-8")
	w.Header().Set("Content-Disposition", `attachment; filename="`+name+`"`)
	if len(rows) == MaxRows {
		w.Header().Set("X-Export-Truncated", "true")
	}
	_, err := io.WriteString(w, out.String())
	return err
}

package csvfile

import (
	"bytes"
	"encoding/csv"
	"errors"
	"fmt"
	"io"
	"regexp"
	"slices"
	"strings"
	"unicode/utf8"

	"golang.org/x/text/encoding/charmap"

	"nuzo/backend/internal/web"
)

// Table is an import: its rows, read by the title of their columns.
type Table struct {
	Rows []Row
	// Ignored lists the titles that mean nothing here, so that a typing mistake shows.
	Ignored []string
	columns map[string]int
}

type Row struct {
	// Line is the number a spreadsheet shows next to the row.
	Line    int
	cells   []string
	columns map[string]int
}

func titleKey(title string) string { return strings.ToLower(strings.TrimSpace(title)) }

func (t Table) Has(title string) bool {
	_, found := t.columns[titleKey(title)]
	return found
}

// Cell is the trimmed value under a title, empty when the column or the cell is missing.
func (r Row) Cell(title string) string {
	at, found := r.columns[titleKey(title)]
	if !found || at >= len(r.cells) {
		return ""
	}
	return r.cells[at]
}

// Read understands our own exports and what Excel, LibreOffice or Google Sheets make of them.
// known are the titles the import uses.
func Read(content []byte, known []string) (Table, error) {
	text, err := decode(content)
	if err != nil {
		return Table{}, err
	}
	reader := csv.NewReader(strings.NewReader(text))
	reader.Comma, reader.FieldsPerRecord = separator(text), -1
	header, err := reader.Read()
	if errors.Is(err, io.EOF) {
		return Table{}, web.BadRequest("Ce fichier est vide.")
	}
	if err != nil {
		return Table{}, unreadable(err)
	}
	table := Table{columns: map[string]int{}, Ignored: []string{}}
	for i, title := range header {
		key := titleKey(title)
		if key == "" {
			continue
		}
		if _, twice := table.columns[key]; twice {
			return Table{}, web.BadRequest(fmt.Sprintf("La colonne « %s » est présente deux fois.", strings.TrimSpace(title)))
		}
		table.columns[key] = i
		if !slices.ContainsFunc(known, func(name string) bool { return titleKey(name) == key }) {
			table.Ignored = append(table.Ignored, strings.TrimSpace(title))
		}
	}
	for line := 2; ; line++ {
		cells, err := reader.Read()
		if errors.Is(err, io.EOF) {
			return table, nil
		}
		if err != nil {
			return Table{}, unreadable(err)
		}
		for i, cell := range cells {
			cells[i] = plain(cell)
		}
		if !slices.ContainsFunc(cells, func(cell string) bool { return cell != "" }) {
			continue
		}
		if slices.ContainsFunc(cells[min(len(header), len(cells)):], func(cell string) bool { return cell != "" }) {
			return Table{}, web.BadRequest(fmt.Sprintf("Ligne %d : il y a plus de cellules que de colonnes.", line))
		}
		if len(table.Rows) == MaxRows {
			return Table{}, web.BadRequest(fmt.Sprintf("%d lignes au maximum par fichier.", MaxRows))
		}
		table.Rows = append(table.Rows, Row{Line: line, cells: cells, columns: table.columns})
	}
}

// decode also takes the older encoding in which Excel in French saves a CSV.
func decode(content []byte) (string, error) {
	if bytes.HasPrefix(content, []byte("PK\x03\x04")) {
		return "", web.BadRequest("C’est un classeur, pas un CSV. Dans votre tableur, enregistrez-le au format « CSV UTF-8 ».")
	}
	if bytes.ContainsRune(content, 0) {
		return "", web.BadRequest("Ce fichier n’est pas un CSV lisible. Enregistrez-le au format « CSV UTF-8 ».")
	}
	content = bytes.TrimPrefix(content, []byte("\uFEFF"))
	if utf8.Valid(content) {
		return string(content), nil
	}
	decoded, err := charmap.Windows1252.NewDecoder().Bytes(content)
	return string(decoded), err
}

// separator is the one that splits the first line the most.
func separator(text string) rune {
	first, _, _ := strings.Cut(text, "\n")
	best := ';'
	for _, candidate := range ",\t" {
		if strings.Count(first, string(candidate)) > strings.Count(first, string(best)) {
			best = candidate
		}
	}
	return best
}

func unreadable(err error) error {
	var parse *csv.ParseError
	if errors.As(err, &parse) {
		return web.BadRequest(fmt.Sprintf("Le fichier ne peut pas être lu autour de la ligne %d : un guillemet est mal placé.", parse.Line))
	}
	return err
}

var textFormula = regexp.MustCompile(`^="([^"]*)"$`)

// plain undoes what Cell and Code add for the spreadsheet.
func plain(cell string) string {
	cell = strings.TrimSpace(cell)
	if match := textFormula.FindStringSubmatch(cell); match != nil {
		return match[1]
	}
	if len(cell) > 1 && cell[0] == '\'' && strings.IndexByte("=+-@", cell[1]) >= 0 {
		return cell[1:]
	}
	return cell
}

// Same says whether a cell still holds the text exported. Excel's older encoding turns what it
// lacks, such as an emoji, into question marks: that is no change either.
func Same(exported, cell string) bool {
	exported = strings.TrimSpace(strings.ReplaceAll(exported, "\r\n", "\n"))
	if exported == cell {
		return true
	}
	var lossy strings.Builder
	for _, char := range exported {
		switch _, known := charmap.Windows1252.EncodeRune(char); {
		case known:
			lossy.WriteRune(char)
		case char > 0xFFFF: // two units in Excel, so two marks
			lossy.WriteString("??")
		default:
			lossy.WriteByte('?')
		}
	}
	return lossy.String() == cell
}

var mangledNumber = regexp.MustCompile(`^\d([.,]\d+)?[eE]\+\d+$`)

// Mangled recognises a code a spreadsheet has turned into a number: "3,01234E+12".
func Mangled(code string) bool { return mangledNumber.MatchString(code) }

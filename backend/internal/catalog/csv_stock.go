package catalog

import (
	"context"
	"fmt"
	"slices"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/web"
)

const (
	variantIDTitle    = "ID variante"
	currentStockTitle = "Stock actuel"
	newStockTitle     = "Nouveau stock"
)

var stockTitles = []string{variantIDTitle, "Produit", "Variante", skuTitle, currentStockTitle, newStockTitle}

// stockExport leaves "Nouveau stock" empty: only the lines filled in change something.
func (s Store) stockExport(ctx context.Context, search string, maxStock int) ([][]string, error) {
	list, err := s.ListInventory(ctx, search, maxStock, web.Page{Limit: csvfile.MaxRows})
	if err != nil {
		return nil, err
	}
	rows := make([][]string, len(list.Items))
	for i, item := range list.Items {
		sku := ""
		if item.SKU != nil {
			sku = *item.SKU
		}
		rows[i] = []string{csvfile.Cell(item.VariantID), csvfile.Cell(item.ProductTitle), csvfile.Cell(strings.Join(item.OptionValues, " / ")),
			csvfile.Code(sku), csvfile.Int(item.Stock), csvfile.Cell("")}
	}
	return rows, nil
}

type stockLine struct {
	line      int
	id, sku   string
	next      int
	expected  int
	hasBefore bool
}

type countedVariant struct {
	ID           string   `db:"id"`
	SKU          string   `db:"sku"`
	ProductTitle string   `db:"title"`
	OptionValues []string `db:"option_values"`
	Stock        int      `db:"stock"`
	Tracked      bool     `db:"track_inventory"`
}

func (v countedVariant) change(next int) ImportChange {
	details := []string{fmt.Sprintf("%d → %d", v.Stock, next)}
	if !v.Tracked {
		details = append(details, "Stock non suivi : il ne limitera pas les ventes tant que le suivi n’est pas activé dans la fiche du produit.")
	}
	return ImportChange{Title: joined(" · ", v.ProductTitle, strings.Join(v.OptionValues, " / ")), Details: details}
}

// ImportStock sets the stock of the lines whose "Nouveau stock" is filled in. A line whose
// stock has moved since the export is refused: a sale made meanwhile must not be erased.
func (s Store) ImportStock(ctx context.Context, table csvfile.Table, reason string, apply bool, staffEmail string) (ImportReport, error) {
	report := newReport(table)
	if !slices.Contains(adjustmentReasons, reason) {
		return report, web.BadRequest("Motif inconnu.")
	}
	lines, skipped, err := stockLines(table)
	if err != nil {
		return report, err
	}
	report.Unchanged = skipped
	err = s.importing(ctx, apply, func(tx pgx.Tx) error {
		variants, err := lockCounted(ctx, tx, lines)
		if err != nil {
			return err
		}
		problems, seen := lineErrors{}, map[string]int{}
		for _, line := range lines {
			variant, problem := line.find(variants, seen)
			if problem != "" {
				problems.add(line.line, problem)
				continue
			}
			if variant.Stock == line.next {
				report.Unchanged++
				continue
			}
			if len(problems) > 0 {
				continue // nothing will be kept: only look for the other mistakes
			}
			if _, err := changeStock(ctx, tx, variant.ID, line.next-variant.Stock, line.next, reason, "Import CSV", staffEmail); err != nil {
				return err
			}
			report.Updated++
			report.list(variant.change(line.next))
		}
		return problems.err()
	})
	return report, err
}

// stockLines also counts the lines left empty.
func stockLines(table csvfile.Table) (lines []stockLine, skipped int, err error) {
	if !table.Has(newStockTitle) || (!table.Has(variantIDTitle) && !table.Has(skuTitle)) {
		return nil, 0, web.BadRequest("Colonnes attendues : « Nouveau stock », et « ID variante » ou « SKU ». Partez du fichier donné par « Exporter ».")
	}
	problems := lineErrors{}
	for _, row := range table.Rows {
		if row.Cell(newStockTitle) == "" {
			skipped++
			continue
		}
		line, problem := readStockLine(row)
		if problem != "" {
			problems.add(row.Line, problem)
		}
		lines = append(lines, line)
	}
	return lines, skipped, problems.err()
}

func readStockLine(row csvfile.Row) (stockLine, string) {
	line := stockLine{line: row.Line, id: strings.ToLower(row.Cell(variantIDTitle)), sku: row.Cell(skuTitle)}
	if line.id == "" && line.sku == "" {
		return line, "« ID variante » ou « SKU » est nécessaire."
	}
	if line.id != "" && !web.IsUUID(line.id) {
		return line, "« ID variante » est invalide."
	}
	if line.id == "" && csvfile.Mangled(line.sku) {
		return line, mangledCode
	}
	next, ok := wholeNumber(row.Cell(newStockTitle))
	if !ok {
		return line, "« Nouveau stock » doit être un nombre entier, positif ou nul."
	}
	line.next = next
	if before := row.Cell(currentStockTitle); before != "" {
		var err error
		if line.expected, err = strconv.Atoi(before); err != nil {
			return line, "« Stock actuel » doit être un nombre entier."
		}
		line.hasBefore = true
	} else if line.id != "" {
		return line, "« Stock actuel » est nécessaire avec « ID variante » : il sert à repérer les ventes faites depuis l’export."
	}
	return line, ""
}

// wholeNumber reads a stock.
func wholeNumber(value string) (int, bool) {
	number, err := strconv.Atoi(value)
	return number, err == nil && number >= 0 && number <= maxStock
}

// lockCounted locks in the order of a sale, by id.
func lockCounted(ctx context.Context, tx pgx.Tx, lines []stockLine) ([]countedVariant, error) {
	ids, skus := []string{}, []string{}
	for _, line := range lines {
		if line.id != "" {
			ids = append(ids, line.id)
		} else {
			skus = append(skus, line.sku)
		}
	}
	return collect[countedVariant](ctx, tx, `
		SELECT v.id, coalesce(v.sku, '') AS sku, p.title, v.option_values, v.stock, v.track_inventory
		FROM product_variants v JOIN products p ON p.id = v.product_id
		WHERE v.id = ANY($1::uuid[]) OR v.sku = ANY($2) ORDER BY v.id FOR UPDATE OF v`, ids, skus)
}

// find gives the variant of a line; seen maps those already met to their line.
func (l stockLine) find(variants []countedVariant, seen map[string]int) (countedVariant, string) {
	at := slices.IndexFunc(variants, func(v countedVariant) bool {
		if l.id != "" {
			return v.ID == l.id
		}
		return v.SKU == l.sku
	})
	if at < 0 {
		return countedVariant{}, "Cette variante n’existe pas ou plus."
	}
	variant := variants[at]
	if first, twice := seen[variant.ID]; twice {
		return variant, fmt.Sprintf("Cette variante est déjà à la ligne %d.", first)
	}
	seen[variant.ID] = l.line
	if l.hasBefore && l.expected != variant.Stock && l.next != variant.Stock {
		return variant, fmt.Sprintf("Le stock est passé de %d à %d depuis l’export. Vérifiez « Nouveau stock », puis mettez %d dans « Stock actuel ».", l.expected, variant.Stock, variant.Stock)
	}
	return variant, ""
}

// joined skips what is empty.
func joined(separator string, parts ...string) string {
	return strings.Join(slices.DeleteFunc(parts, func(part string) bool { return part == "" }), separator)
}

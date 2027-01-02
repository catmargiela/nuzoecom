package catalog

import (
	"context"
	"fmt"
	"slices"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/web"
)

// productExport gives one line per variant; the product's own fields are on its first line only.
func (s Store) productExport(ctx context.Context, filter ProductFilter) ([][]string, error) {
	list, err := s.ListProducts(ctx, filter, web.Page{Limit: csvfile.MaxRows})
	if err != nil {
		return nil, err
	}
	ids, place := make([]string, len(list.Items)), map[string]int{}
	for i, item := range list.Items {
		ids[i], place[item.ID] = item.ID, i
	}
	products, err := loadProducts(ctx, s.DB, `id = ANY($1::uuid[])`, ids)
	if err != nil {
		return nil, err
	}
	slices.SortFunc(products, func(a, b Product) int { return place[a.ID] - place[b.ID] })
	rows := [][]string{}
	for _, product := range products {
		rows = append(rows, productRows(product.input())...)
	}
	return rows[:min(len(rows), csvfile.MaxRows)], nil
}

func productRows(product ProductInput) [][]string {
	empty := csvfile.Cell("")
	rows := make([][]string, len(product.Variants))
	for i, variant := range product.Variants {
		row := []string{csvfile.Cell(product.Handle), empty}
		if i == 0 {
			row[1] = csvfile.Int(product.Version)
		}
		for _, field := range productFields {
			if i == 0 {
				row = append(row, field.write(field.get(product)))
			} else {
				row = append(row, empty)
			}
		}
		for at := range maxOptions {
			if at < len(product.Options) {
				row = append(row, csvfile.Cell(product.Options[at].Name), csvfile.Cell(variant.OptionValues[at]))
			} else {
				row = append(row, empty, empty)
			}
		}
		for _, field := range variantFields {
			row = append(row, field.write(field.get(variant)))
		}
		rows[i] = append(row, empty)
	}
	return rows
}

// ImportProducts creates the products whose handle is new and completes the others. It never
// deletes: products, variants and photos that are not in the file stay as they are.
func (s Store) ImportProducts(ctx context.Context, table csvfile.Table, apply bool, staffEmail string) (ImportReport, error) {
	report := newReport(table)
	groups, err := groupByHandle(table)
	if err != nil {
		return report, err
	}
	err = s.importing(ctx, apply, func(tx pgx.Tx) error {
		current, err := lockProducts(ctx, tx, groups)
		if err != nil {
			return err
		}
		problems, edits := lineErrors{}, make([]*productEdit, len(groups))
		for i, group := range groups {
			edits[i] = group.edit(table, current[group.handle], problems)
		}
		if err := problems.err(); err != nil {
			return err
		}
		inside := Store{DB: tx}
		for _, edit := range edits {
			if err := inside.saveEdit(ctx, edit, &report, staffEmail); err != nil {
				return err
			}
		}
		return sharedSKUs(ctx, tx, edits)
	})
	return report, err
}

func (s Store) saveEdit(ctx context.Context, edit *productEdit, report *ImportReport, staffEmail string) error {
	details := edit.details()
	var err error
	switch {
	case edit.id == "":
		report.Created++
		_, err = s.CreateProduct(ctx, edit.next, staffEmail)
	case len(details) == 0:
		report.Unchanged++
		return nil
	default:
		report.Updated++
		_, err = s.UpdateProduct(ctx, edit.id, edit.next, staffEmail)
	}
	report.list(ImportChange{Title: edit.next.Title, Details: details})
	return err
}

// productLines are the lines of one product, in the order of the file.
type productLines struct {
	handle string
	rows   []csvfile.Row
}

func groupByHandle(table csvfile.Table) ([]productLines, error) {
	if !table.Has(handleTitle) || !table.Has(nameTitle) {
		return nil, web.BadRequest("Colonnes attendues : « Identifiant » et « Titre ». Partez du fichier donné par « Exporter ».")
	}
	groups, place, problems := []productLines{}, map[string]int{}, lineErrors{}
	for _, row := range table.Rows {
		handle := row.Cell(handleTitle)
		if handle == "" {
			problems.add(row.Line, "« Identifiant » est nécessaire sur chaque ligne.")
			continue
		}
		at, known := place[handle]
		if !known {
			at = len(groups)
			place[handle] = at
			groups = append(groups, productLines{handle: handle})
		}
		groups[at].rows = append(groups[at].rows, row)
	}
	return groups, problems.err()
}

// lockProducts locks everything the import may write, in the order used everywhere: products,
// variants as a sale does, then collections, each by id.
func lockProducts(ctx context.Context, tx pgx.Tx, groups []productLines) (map[string]*Product, error) {
	handles := make([]string, len(groups))
	for i, group := range groups {
		handles[i] = group.handle
	}
	for _, sql := range []string{
		`SELECT id FROM products WHERE handle = ANY($1) ORDER BY id FOR UPDATE`,
		`SELECT id FROM product_variants WHERE product_id IN (SELECT id FROM products WHERE handle = ANY($1)) ORDER BY id FOR UPDATE`,
		`SELECT id FROM collections WHERE id IN (SELECT cp.collection_id FROM collection_products cp JOIN products p ON p.id = cp.product_id WHERE p.handle = ANY($1)) ORDER BY id FOR UPDATE`,
	} {
		if _, err := tx.Exec(ctx, sql, handles); err != nil {
			return nil, err
		}
	}
	products, err := loadProducts(ctx, tx, `handle = ANY($1)`, handles)
	if err != nil {
		return nil, err
	}
	found := make(map[string]*Product, len(products))
	for i := range products {
		found[products[i].Handle] = &products[i]
	}
	return found, nil
}

// sharedSKUs finds, before the constraint does, which lines use the SKU of another variant.
func sharedSKUs(ctx context.Context, tx pgx.Tx, edits []*productEdit) error {
	lines, skus := map[string][]int{}, []string{}
	for _, edit := range edits {
		for at, line := range edit.lines {
			if sku := edit.next.Variants[at].SKU; sku != "" {
				lines[sku] = append(lines[sku], line)
				skus = append(skus, sku)
			}
		}
	}
	rows, err := tx.Query(ctx, `SELECT sku FROM product_variants WHERE sku = ANY($1) GROUP BY sku HAVING count(*) > 1`, skus)
	if err != nil {
		return err
	}
	shared, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return err
	}
	problems := lineErrors{}
	for _, sku := range shared {
		for _, line := range lines[sku] {
			problems.add(line, fmt.Sprintf("Le SKU « %s » est déjà utilisé par une autre variante.", sku))
		}
	}
	return problems.err()
}

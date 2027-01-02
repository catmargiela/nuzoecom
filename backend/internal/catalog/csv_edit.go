package catalog

import (
	"errors"
	"fmt"
	"maps"
	"slices"
	"strconv"
	"strings"

	"nuzo/backend/internal/csvfile"
	"nuzo/backend/internal/web"
)

// productEdit is a product as the file wants it.
type productEdit struct {
	// id is empty for a new product.
	id           string
	before, next ProductInput
	// lines maps the variants of next found in the file to their line.
	lines map[int]int
}

func (g productLines) edit(table csvfile.Table, current *Product, problems lineErrors) *productEdit {
	edit := &productEdit{next: ProductInput{Handle: g.handle, Status: statusDraft}, lines: map[int]int{}}
	if current != nil {
		edit.id, edit.before, edit.next = current.ID, current.input(), current.input()
	}
	edit.next.Options, edit.next.Variants = cloneOptions(edit.next.Options), slices.Clone(edit.next.Variants)
	known := len(problems)
	g.readProduct(table, &edit.next, problems)
	g.readOptions(edit, problems)
	if hasVariantColumns(table) {
		for _, row := range g.rows {
			edit.readVariant(table, row, problems)
		}
	} else if len(g.rows) > 1 {
		problems.add(g.rows[1].Line, "Ce produit est déjà plus haut. Sans colonne de variante, une seule ligne par produit.")
	}
	if len(problems) > known {
		return edit
	}
	clean, err := validProduct(edit.next)
	var invalid *web.Error
	if errors.As(err, &invalid) {
		edit.place(invalid.Fields, g.rows[0].Line, problems)
		return edit
	}
	edit.next = clean
	// An old file must not bring back what has been corrected since.
	version := g.rows[0].Cell(versionTitle)
	if current != nil && version != "" && version != strconv.Itoa(current.Version) && len(edit.details()) > 0 {
		problems.add(g.rows[0].Line, "Ce produit a été modifié depuis l’export. Exportez-le à nouveau, ou videz la cellule « Version » pour appliquer le fichier quand même.")
	}
	return edit
}

func cloneOptions(options []Option) []Option {
	out := make([]Option, len(options))
	for i, option := range options {
		out[i] = Option{Name: option.Name, Values: slices.Clone(option.Values)}
	}
	return out
}

func hasVariantColumns(table csvfile.Table) bool {
	return table.Has(optionValueTitle(0)) || table.Has(initialStockTitle) ||
		slices.ContainsFunc(variantFields, func(field column[VariantInput]) bool { return table.Has(field.title) })
}

// put writes a cell, unless it already says what the field holds.
func (c column[T]) put(item *T, value string) string {
	if csvfile.Same(c.get(*item), value) {
		return ""
	}
	return c.set(item, value)
}

func (g productLines) readProduct(table csvfile.Table, product *ProductInput, problems lineErrors) {
	first := g.rows[0]
	// Lines sorted in the spreadsheet would otherwise empty the whole product.
	if first.Cell(nameTitle) == "" {
		problems.add(first.Line, "« Titre » est nécessaire sur la première ligne de chaque produit.")
		return
	}
	for _, field := range productFields {
		if !table.Has(field.title) {
			continue
		}
		value := first.Cell(field.title)
		if problem := field.put(product, value); problem != "" {
			problems.add(first.Line, field.title+" : "+problem)
		}
		for _, row := range g.rows[1:] {
			if other := row.Cell(field.title); other != "" && other != value {
				problems.add(row.Line, fmt.Sprintf("« %s » se remplit sur la première ligne du produit (ligne %d).", field.title, first.Line))
			}
		}
	}
}

// readOptions names the options of a new product; those of an existing one are only checked.
func (g productLines) readOptions(edit *productEdit, problems lineErrors) {
	for i := range maxOptions {
		for _, row := range g.rows {
			name := row.Cell(optionNameTitle(i))
			switch {
			case name == "":
			case i < len(edit.next.Options):
				if edit.next.Options[i].Name != name {
					problems.add(row.Line, fmt.Sprintf("L’option %d de ce produit s’appelle « %s ».", i+1, edit.next.Options[i].Name))
				}
			case edit.id != "":
				problems.add(row.Line, fmt.Sprintf("Ce produit n’a pas d’option « %s ». Ajoutez-la d’abord dans sa fiche.", name))
			case i > len(edit.next.Options):
				problems.add(row.Line, fmt.Sprintf("« %s » est vide.", optionNameTitle(i-1)))
			default:
				edit.next.Options = append(edit.next.Options, Option{Name: name})
			}
		}
	}
}

func (e *productEdit) readVariant(table csvfile.Table, row csvfile.Row, problems lineErrors) {
	values := make([]string, len(e.next.Options))
	for i := range maxOptions {
		value := row.Cell(optionValueTitle(i))
		switch {
		case i >= len(values) && value != "":
			problems.add(row.Line, fmt.Sprintf("« %s » est rempli, mais ce produit n’a pas cette option.", optionValueTitle(i)))
			return
		case i < len(values) && value == "":
			problems.add(row.Line, fmt.Sprintf("« %s » est nécessaire (%s).", optionValueTitle(i), e.next.Options[i].Name))
			return
		case i < len(values):
			values[i] = e.optionValue(i, value)
		}
	}
	at := slices.IndexFunc(e.next.Variants, func(v VariantInput) bool { return slices.Equal(v.OptionValues, values) })
	if at < 0 {
		at = len(e.next.Variants)
		e.next.Variants = append(e.next.Variants, VariantInput{OptionValues: values, TrackInventory: true})
	}
	if first, twice := e.lines[at]; twice {
		problems.add(row.Line, fmt.Sprintf("Cette variante est déjà à la ligne %d.", first))
		return
	}
	e.lines[at] = row.Line
	variant := &e.next.Variants[at]
	for _, field := range variantFields {
		if !table.Has(field.title) {
			continue
		}
		if problem := field.put(variant, row.Cell(field.title)); problem != "" {
			problems.add(row.Line, field.title+" : "+problem)
		}
	}
	if variant.ID == "" && row.Cell(priceTitle) == "" {
		problems.add(row.Line, "« Prix » est nécessaire pour une nouvelle variante.")
	}
	readInitialStock(variant, row, problems)
}

func readInitialStock(variant *VariantInput, row csvfile.Row, problems lineErrors) {
	value := row.Cell(initialStockTitle)
	if value == "" {
		return
	}
	if variant.ID != "" {
		problems.add(row.Line, "« Stock de départ » ne sert qu’aux nouvelles variantes. Pour celle-ci, importez le stock depuis la page Stock.")
		return
	}
	stock, ok := wholeNumber(value)
	if !ok {
		problems.add(row.Line, "« Stock de départ » doit être un nombre entier, positif ou nul.")
	}
	variant.InitialStock = stock
}

// optionValue gives the name already in use, whatever the case typed, or adds the value.
func (e *productEdit) optionValue(option int, name string) string {
	values := e.next.Options[option].Values
	if at := slices.IndexFunc(values, func(v OptionValue) bool { return strings.EqualFold(v.Name, name) }); at >= 0 {
		return values[at].Name
	}
	e.next.Options[option].Values = append(values, OptionValue{Name: name})
	return name
}

// place puts the messages of validProduct ("variants.2.priceCents") on the lines of the file.
func (e *productEdit) place(fields map[string]string, first int, problems lineErrors) {
	for _, field := range slices.Sorted(maps.Keys(fields)) {
		line, name := first, ""
		for _, column := range productFields {
			if field == column.field {
				name = column.title
			}
		}
		if field == "handle" {
			name = handleTitle
		}
		for at, variantLine := range e.lines {
			if rest, found := strings.CutPrefix(field, fmt.Sprintf("variants.%d.", at)); found {
				line = variantLine
				for _, column := range variantFields {
					if rest == column.field {
						name = column.title
					}
				}
			}
		}
		problems.add(line, joined(" : ", name, fields[field]))
	}
}

// details says in words what changes, nothing when the product stays the same.
func (e *productEdit) details() []string {
	details := []string{}
	if e.id == "" {
		details = append(details, "Nouveau produit : "+strings.ToLower(statusNames[e.next.Status]))
	} else {
		details = append(details, differences(productFields, e.before, e.next)...)
	}
	for at, variant := range e.next.Variants {
		name := strings.Join(variant.OptionValues, " / ")
		if variant.ID == "" {
			line := "Nouvelle variante, " + formatCents(variant.PriceCents) + " €"
			if variant.InitialStock > 0 {
				line += fmt.Sprintf(", %d en stock", variant.InitialStock)
			}
			details = append(details, joined(" · ", name, line))
			continue
		}
		// Existing variants keep their place: the file only adds after them.
		if changes := differences(variantFields, e.before.Variants[at], variant); len(changes) > 0 {
			details = append(details, joined(" · ", name, strings.Join(changes, ", ")))
		}
	}
	return details
}

func differences[T any](fields []column[T], before, after T) []string {
	out := []string{}
	for _, field := range fields {
		if old, now := field.get(before), field.get(after); old != now {
			out = append(out, field.title+" : "+shown(old, now))
		}
	}
	return out
}

func shown(old, now string) string {
	const longest = 60
	if now == "" {
		return "vidé"
	}
	if len([]rune(old)) > longest || len([]rune(now)) > longest {
		return "texte modifié"
	}
	flat := strings.NewReplacer("\r", "", "\n", " / ")
	if old == "" {
		return "ajouté, « " + flat.Replace(now) + " »"
	}
	return flat.Replace(old) + " → " + flat.Replace(now)
}

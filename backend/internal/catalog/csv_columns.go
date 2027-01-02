package catalog

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"

	"nuzo/backend/internal/csvfile"
)

const (
	handleTitle       = "Identifiant"
	versionTitle      = "Version"
	nameTitle         = "Titre"
	skuTitle          = "SKU"
	priceTitle        = "Prix"
	initialStockTitle = "Stock de départ"

	mangledCode = "Le tableur a transformé ce code en nombre. Mettez la colonne au format texte et saisissez-le à nouveau."
)

// A column reads and writes one field. set answers what is wrong with the value, if anything;
// it is only called for a value other than the one get gives.
type column[T any] struct {
	title string
	// field is its name in the messages of validProduct.
	field string
	get   func(T) string
	set   func(*T, string) string
	write func(string) string
}

func textColumn[T any](title, field string, at func(*T) *string) column[T] {
	return column[T]{title, field, func(item T) string { return *at(&item) }, func(item *T, value string) string { *at(item) = value; return "" }, csvfile.Cell}
}

func codeColumn[T any](title, field string, at func(*T) *string) column[T] {
	c := textColumn(title, field, at)
	c.write = csvfile.Code
	c.set = func(item *T, value string) string {
		if csvfile.Mangled(value) {
			return mangledCode
		}
		*at(item) = value
		return ""
	}
	return c
}

func listColumn(title, field, separator string, at func(*ProductInput) *[]string) column[ProductInput] {
	// validProduct trims the items and drops the empty ones.
	set := func(p *ProductInput, value string) string { *at(p) = strings.Split(value, separator[:1]); return "" }
	return column[ProductInput]{title, field, func(p ProductInput) string { return strings.Join(*at(&p), separator) }, set, csvfile.Cell}
}

// yesNoColumn leaves the field as it is when the cell is empty.
func yesNoColumn(title, field string, at func(*VariantInput) *bool) column[VariantInput] {
	get := func(v VariantInput) string {
		if *at(&v) {
			return "Oui"
		}
		return "Non"
	}
	set := func(v *VariantInput, value string) string {
		switch strings.ToLower(value) {
		case "oui":
			*at(v) = true
		case "non":
			*at(v) = false
		case "":
		default:
			return "« Oui » ou « Non » attendu."
		}
		return ""
	}
	return column[VariantInput]{title, field, get, set, csvfile.Cell}
}

var (
	amountNoise   = strings.NewReplacer(" ", "", "\u00a0", "", "\u202f", "", "€", "", ",", ".")
	amountPattern = regexp.MustCompile(`^(\d{1,7})(?:\.(\d{1,2}))?$`)
)

func parseCents(value string) (int, bool) {
	match := amountPattern.FindStringSubmatch(amountNoise.Replace(value))
	if match == nil {
		return 0, false
	}
	cents, err := strconv.Atoi(match[1] + (match[2] + "00")[:2])
	return cents, err == nil
}

func formatCents(cents int) string { return fmt.Sprintf("%d,%02d", cents/100, cents%100) }

const badAmount = "Montant attendu, par exemple 49,90."

// optionalCents empties the amount when the cell is empty.
func optionalCents(title, field string, at func(*VariantInput) **int) column[VariantInput] {
	get := func(v VariantInput) string {
		if cents := *at(&v); cents != nil {
			return formatCents(*cents)
		}
		return ""
	}
	set := func(v *VariantInput, value string) string {
		if value == "" {
			*at(v) = nil
			return ""
		}
		cents, ok := parseCents(value)
		if !ok {
			return badAmount
		}
		*at(v) = &cents
		return ""
	}
	return column[VariantInput]{title, field, get, set, csvfile.Cell}
}

func setPrice(v *VariantInput, value string) string {
	if value == "" {
		return ""
	}
	cents, ok := parseCents(value)
	if !ok {
		return badAmount
	}
	v.PriceCents = cents
	return ""
}

func setWeight(v *VariantInput, value string) string {
	if value == "" {
		return ""
	}
	grams, err := strconv.Atoi(value)
	if err != nil {
		return "Nombre entier de grammes attendu."
	}
	v.WeightGrams = grams
	return ""
}

var statusNames = map[string]string{"active": "Actif", "draft": "Brouillon", "archived": "Archivé"}

func setStatus(p *ProductInput, value string) string {
	if value == "" {
		return ""
	}
	for status, name := range statusNames {
		if strings.EqualFold(name, value) {
			p.Status = status
			return ""
		}
	}
	return "« Actif », « Brouillon » ou « Archivé » attendu."
}

var productFields = []column[ProductInput]{
	textColumn(nameTitle, "title", func(p *ProductInput) *string { return &p.Title }),
	textColumn("Accroche", "tagline", func(p *ProductInput) *string { return &p.Tagline }),
	textColumn("Description", "description", func(p *ProductInput) *string { return &p.Description }),
	listColumn("Points forts", "highlights", "\n", func(p *ProductInput) *[]string { return &p.Highlights }),
	{"Statut", "status", func(p ProductInput) string { return statusNames[p.Status] }, setStatus, csvfile.Cell},
	textColumn("Type", "productType", func(p *ProductInput) *string { return &p.ProductType }),
	textColumn("Marque", "vendor", func(p *ProductInput) *string { return &p.Vendor }),
	listColumn("Étiquettes", "tags", ", ", func(p *ProductInput) *[]string { return &p.Tags }),
	textColumn("Titre SEO", "seoTitle", func(p *ProductInput) *string { return &p.SEOTitle }),
	textColumn("Description SEO", "seoDescription", func(p *ProductInput) *string { return &p.SEODescription }),
}

var variantFields = []column[VariantInput]{
	codeColumn(skuTitle, "sku", func(v *VariantInput) *string { return &v.SKU }),
	codeColumn("Code-barres", "barcode", func(v *VariantInput) *string { return &v.Barcode }),
	{priceTitle, "priceCents", func(v VariantInput) string { return formatCents(v.PriceCents) }, setPrice, csvfile.Cell},
	optionalCents("Prix barré", "compareAtCents", func(v *VariantInput) **int { return &v.CompareAtCents }),
	optionalCents("Coût", "costCents", func(v *VariantInput) **int { return &v.CostCents }),
	{"Poids (g)", "weightGrams", func(v VariantInput) string { return strconv.Itoa(v.WeightGrams) }, setWeight, csvfile.Cell},
	yesNoColumn("Suivi du stock", "trackInventory", func(v *VariantInput) *bool { return &v.TrackInventory }),
	yesNoColumn("Vente sans stock", "allowBackorder", func(v *VariantInput) *bool { return &v.AllowBackorder }),
}

func optionNameTitle(i int) string  { return fmt.Sprintf("Nom option %d", i+1) }
func optionValueTitle(i int) string { return fmt.Sprintf("Valeur option %d", i+1) }

// productTitles is the header of the file, one line per variant.
func productTitles() []string {
	titles := []string{handleTitle, versionTitle}
	for _, field := range productFields {
		titles = append(titles, field.title)
	}
	for i := range maxOptions {
		titles = append(titles, optionNameTitle(i), optionValueTitle(i))
	}
	for _, field := range variantFields {
		titles = append(titles, field.title)
	}
	return append(titles, initialStockTitle)
}

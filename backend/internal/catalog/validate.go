package catalog

import (
	"fmt"
	"net/url"
	"regexp"
	"slices"
	"strings"
	"unicode"
	"unicode/utf8"

	"golang.org/x/text/unicode/norm"

	"nuzo/backend/internal/web"
)

const (
	maxOptions   = 3
	maxHandle    = 100
	maxVariants  = 100
	maxMedia     = 100
	maxCents     = 100_000_00
	maxStock     = 1_000_000
	statusDraft  = "draft"
	statusActive = "active"
)

var (
	statuses          = []string{statusDraft, statusActive, "archived"}
	adjustmentReasons = []string{"correction", "count", "received", "return_restock", "damaged", "theft_or_loss", "promotion"}
	handlePattern     = regexp.MustCompile(`^[a-z0-9]+(-[a-z0-9]+)*$`)
	hexPattern        = regexp.MustCompile(`^#[0-9A-Fa-f]{6}$`)
)

// Slugify turns "L’Essentiel 360°" into "l-essentiel-360".
func Slugify(title string) string {
	var out strings.Builder
	for _, char := range norm.NFD.String(strings.ToLower(title)) {
		switch {
		case char >= 'a' && char <= 'z', char >= '0' && char <= '9':
			out.WriteRune(char)
		case unicode.Is(unicode.Mn, char): // accent split from its letter
		case out.Len() > 0 && !strings.HasSuffix(out.String(), "-"):
			out.WriteByte('-')
		}
	}
	return strings.Trim(out.String(), "-")
}

type checker struct{ fields map[string]string }

func (c *checker) add(field, message string) {
	if c.fields == nil {
		c.fields = map[string]string{}
	}
	if _, exists := c.fields[field]; !exists {
		c.fields[field] = message
	}
}

func (c *checker) err() error {
	if len(c.fields) == 0 {
		return nil
	}
	return web.Invalid(c.fields)
}

func (c *checker) text(field, value string, max int) string {
	value = strings.TrimSpace(value)
	if utf8.RuneCountInString(value) > max {
		c.add(field, fmt.Sprintf("%d caractères au maximum.", max))
	}
	if strings.ContainsRune(value, 0) {
		c.add(field, "Caractère interdit.")
	}
	return value
}

func (c *checker) required(field, value string, max int) string {
	value = c.text(field, value, max)
	if value == "" {
		c.add(field, "Ce champ est obligatoire.")
	}
	return value
}

// list trims the lines and drops empty ones and repeats; never nil.
func (c *checker) list(field string, values []string, maxItems, maxLength int) []string {
	out := make([]string, 0, len(values))
	for _, value := range values {
		if value = c.text(field, value, maxLength); value != "" && !slices.Contains(out, value) {
			out = append(out, value)
		}
	}
	if len(out) > maxItems {
		c.add(field, fmt.Sprintf("%d éléments au maximum.", maxItems))
	}
	return out
}

func (c *checker) handle(value, title string) string {
	value = strings.TrimSpace(value)
	if value == "" {
		value = Slugify(title)
		value = strings.TrimRight(value[:min(len(value), maxHandle)], "-")
	}
	if len(value) > maxHandle || !handlePattern.MatchString(value) {
		c.add("handle", "Lettres minuscules, chiffres et tirets uniquement.")
	}
	return value
}

func (c *checker) cents(field string, value *int) {
	if value != nil && (*value < 0 || *value > maxCents) {
		c.add(field, "Montant invalide.")
	}
}

func (c *checker) ids(field string, values []string) []string {
	out := make([]string, 0, len(values))
	for _, id := range values {
		if !web.IsUUID(id) {
			c.add(field, "Identifiant invalide.")
		} else if !slices.Contains(out, id) {
			out = append(out, id)
		}
	}
	return out
}

func (c *checker) imageURL(field, value string) string {
	value = c.text(field, value, 2000)
	if value == "" {
		return value
	}
	parsed, err := url.Parse(value)
	local := err == nil && parsed.Scheme == "" && parsed.Host == "" && strings.HasPrefix(value, "/") && !strings.HasPrefix(value, "//")
	remote := err == nil && parsed.Scheme == "https" && parsed.Host != ""
	if !local && !remote {
		c.add(field, "Une adresse https:// ou un fichier importé est attendu.")
	}
	return value
}

// validProduct returns a cleaned copy of the input, ready to store.
func validProduct(in ProductInput) (ProductInput, error) {
	c := &checker{}
	out := in
	out.Title = c.required("title", in.Title, 255)
	out.Handle = c.handle(in.Handle, out.Title)
	out.Tagline = c.text("tagline", in.Tagline, 300)
	out.Description = c.text("description", in.Description, 20_000)
	out.Highlights = c.list("highlights", in.Highlights, 20, 300)
	out.ProductType = c.text("productType", in.ProductType, 100)
	out.Vendor = c.text("vendor", in.Vendor, 100)
	out.Tags = c.list("tags", in.Tags, 50, 60)
	out.SEOTitle = c.text("seoTitle", in.SEOTitle, 70)
	out.SEODescription = c.text("seoDescription", in.SEODescription, 320)
	out.CollectionIDs = c.ids("collectionIds", in.CollectionIDs)
	if !slices.Contains(statuses, in.Status) {
		c.add("status", "Statut inconnu.")
	}
	out.Options = c.options(in.Options)
	out.Variants = c.variants(in.Variants, out.Options)
	out.Media = c.media(in.Media, out.Options)
	return out, c.err()
}

func (c *checker) options(options []Option) []Option {
	if len(options) > maxOptions {
		c.add("options", "3 options au maximum.")
	}
	out := make([]Option, 0, len(options))
	names := map[string]bool{}
	for i, option := range options {
		field := fmt.Sprintf("options.%d", i)
		clean := Option{Name: c.required(field+".name", option.Name, 60), Values: make([]OptionValue, 0, len(option.Values))}
		if names[clean.Name] {
			c.add(field+".name", "Deux options portent le même nom.")
		}
		names[clean.Name] = true
		if len(option.Values) == 0 || len(option.Values) > maxVariants {
			c.add(field+".values", "Ajoutez entre 1 et 100 valeurs.")
		}
		seen := map[string]bool{}
		for j, value := range option.Values {
			at := fmt.Sprintf("%s.values.%d", field, j)
			value.Name = c.required(at, value.Name, 100)
			value.Code = c.text(at, value.Code, 60)
			if value.Code == "" {
				value.Code = Slugify(value.Name)
			}
			if value.Hex != "" && !hexPattern.MatchString(value.Hex) {
				c.add(at, "Couleur attendue au format #RRGGBB.")
			}
			if seen[value.Name] {
				c.add(at, "Valeur en double.")
			}
			seen[value.Name] = true
			clean.Values = append(clean.Values, value)
		}
		out = append(out, clean)
	}
	return out
}

func hasValue(option Option, name string) bool {
	return slices.ContainsFunc(option.Values, func(value OptionValue) bool { return value.Name == name })
}

func (c *checker) variants(variants []VariantInput, options []Option) []VariantInput {
	if len(variants) == 0 || len(variants) > maxVariants {
		c.add("variants", "Un produit a entre 1 et 100 variantes.")
	}
	out := make([]VariantInput, 0, len(variants))
	combinations, ids := map[string]bool{}, map[string]bool{}
	for i, variant := range variants {
		field := fmt.Sprintf("variants.%d", i)
		variant.OptionValues = append([]string{}, variant.OptionValues...)
		c.variantOptions(field, variant.OptionValues, options)
		key := strings.Join(variant.OptionValues, "\x00")
		if combinations[key] {
			c.add(field+".optionValues", "Cette variante existe déjà.")
		}
		combinations[key] = true
		if variant.ID != "" {
			if !web.IsUUID(variant.ID) || ids[variant.ID] {
				c.add(field+".id", "Identifiant invalide ou en double.")
			}
			ids[variant.ID] = true
		}
		variant.SKU = c.text(field+".sku", variant.SKU, 100)
		variant.Barcode = c.text(field+".barcode", variant.Barcode, 100)
		c.cents(field+".priceCents", &variant.PriceCents)
		c.cents(field+".compareAtCents", variant.CompareAtCents)
		c.cents(field+".costCents", variant.CostCents)
		if variant.CompareAtCents != nil && *variant.CompareAtCents <= variant.PriceCents {
			c.add(field+".compareAtCents", "Le prix barré doit être supérieur au prix de vente.")
		}
		if variant.WeightGrams < 0 || variant.WeightGrams > maxStock {
			c.add(field+".weightGrams", "Poids invalide.")
		}
		if variant.InitialStock < 0 || variant.InitialStock > maxStock {
			c.add(field+".initialStock", "Stock invalide.")
		}
		out = append(out, variant)
	}
	return out
}

func (c *checker) variantOptions(field string, values []string, options []Option) {
	if len(values) != len(options) {
		c.add(field+".optionValues", "Une valeur est attendue pour chaque option.")
		return
	}
	for i, value := range values {
		if !hasValue(options[i], value) {
			c.add(field+".optionValues", "Valeur absente des options du produit.")
		}
	}
}

func (c *checker) media(media []Media, options []Option) []Media {
	if len(media) > maxMedia {
		c.add("media", "100 images au maximum.")
	}
	out := make([]Media, 0, len(media))
	for i, item := range media {
		field := fmt.Sprintf("media.%d", i)
		item.URL = c.imageURL(field+".url", item.URL)
		if item.URL == "" {
			c.add(field+".url", "Image manquante.")
		}
		item.Alt = c.text(field+".alt", item.Alt, 512)
		if item.OptionValue != "" && !slices.ContainsFunc(options, func(o Option) bool { return hasValue(o, item.OptionValue) }) {
			c.add(field+".optionValue", "Valeur absente des options du produit.")
		}
		out = append(out, item)
	}
	return out
}

func validCollection(in CollectionInput) (CollectionInput, error) {
	c := &checker{}
	out := in
	out.Title = c.required("title", in.Title, 255)
	out.Handle = c.handle(in.Handle, out.Title)
	out.Description = c.text("description", in.Description, 5000)
	out.ImageURL = c.imageURL("imageUrl", in.ImageURL)
	out.ProductIDs = c.ids("productIds", in.ProductIDs)
	return out, c.err()
}

func validAdjustment(in AdjustmentInput) (AdjustmentInput, error) {
	c := &checker{}
	if !web.IsUUID(in.VariantID) {
		c.add("variantId", "Identifiant invalide.")
	}
	switch {
	case in.Mode != "delta" && in.Mode != "set":
		c.add("mode", "« delta » ou « set » attendu.")
	case in.Quantity < -maxStock || in.Quantity > maxStock, in.Mode == "set" && in.Quantity < 0:
		c.add("quantity", "Quantité invalide.")
	}
	if !slices.Contains(adjustmentReasons, in.Reason) {
		c.add("reason", "Motif inconnu.")
	}
	in.Note = c.text("note", in.Note, 500)
	return in, c.err()
}

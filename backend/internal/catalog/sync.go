package catalog

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/jackc/pgx/v5"
)

// Sync brings into the catalog what the storefront's code has and the catalog lacks:
// products, colours and photos. A product still exactly as it was imported is replaced by
// its current version in the code; one the back office has changed only gains what is
// missing and loses nothing. It cannot tell what was never imported from what was removed
// on purpose, which would come back: hence the preview (apply false), to be read first.
// Returns one line per product changed.
func (s Store) Sync(ctx context.Context, imagesDir string, save ImageSaver, apply bool) ([]string, error) {
	var changes []string
	err := pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		var err error
		changes, err = Store{DB: tx}.sync(ctx, imagesDir, save)
		if err == nil && !apply {
			return errPreview
		}
		return err
	})
	if err != nil && !errors.Is(err, errPreview) {
		return nil, err
	}
	return changes, nil
}

// errPreview undoes the transaction of a preview. Pictures already saved stay: unused files.
var errPreview = errors.New("preview")

func (s Store) sync(ctx context.Context, imagesDir string, save ImageSaver) ([]string, error) {
	var data seedData
	if err := json.Unmarshal(seedJSON, &data); err != nil {
		return nil, err
	}
	collections, err := s.collectionIDs(ctx)
	if err != nil {
		return nil, err
	}
	image := func(file string) (string, error) {
		content, err := os.ReadFile(filepath.Join(imagesDir, file))
		if err != nil {
			return "", err
		}
		return save(content)
	}
	var changes []string
	for _, p := range data.Products {
		want, err := s.seedInput(ctx, p, data, collections, image)
		if err != nil {
			return nil, fmt.Errorf("product %s: %w", p.Handle, err)
		}
		// A collection deleted since the import stays deleted.
		want.CollectionIDs = slices.DeleteFunc(want.CollectionIDs, func(id string) bool { return id == "" })
		change, err := s.syncProduct(ctx, want)
		if err != nil {
			return nil, fmt.Errorf("product %s: %w", p.Handle, err)
		}
		if change != "" {
			changes = append(changes, p.Handle+": "+change)
		}
	}
	return changes, s.spreadCreation(ctx, data.Products)
}

func (s Store) collectionIDs(ctx context.Context) (map[string]string, error) {
	rows, err := s.DB.Query(ctx, `SELECT handle, id::text FROM collections`)
	if err != nil {
		return nil, err
	}
	ids := map[string]string{}
	var handle, id string
	_, err = pgx.ForEachRow(rows, []any{&handle, &id}, func() error { ids[handle] = id; return nil })
	return ids, err
}

func (s Store) syncProduct(ctx context.Context, want ProductInput) (string, error) {
	found, err := loadProducts(ctx, s.DB, `handle = $1`, want.Handle)
	if err != nil {
		return "", err
	}
	if len(found) == 0 {
		_, err := s.CreateProduct(ctx, want, seedAuthor)
		return "created", err
	}
	current := found[0]
	have := current.input()
	next, change := withMissing(have, want), "completed"
	if untouched(current) {
		next, change = replaced(have, want), "never edited, replaced by the version of the code"
	}
	if same(have, next) {
		return "", nil
	}
	_, err = s.UpdateProduct(ctx, current.ID, next, seedAuthor)
	return change + difference(have, next), err
}

// difference names the variants and counts the photos that come and go.
func difference(have, next ProductInput) string {
	variants := func(p ProductInput) (names []string) {
		for _, v := range p.Variants {
			names = append(names, strings.Join(v.OptionValues, " / "))
		}
		return names
	}
	photos := func(p ProductInput) (urls []string) {
		for _, m := range p.Media {
			urls = append(urls, m.URL)
		}
		return urls
	}
	without := func(list, other []string) []string {
		return slices.DeleteFunc(slices.Clone(list), func(item string) bool { return slices.Contains(other, item) })
	}
	return fmt.Sprintf("; variants added %q, removed %q; photos added %d, removed %d",
		without(variants(next), variants(have)), without(variants(have), variants(next)),
		len(without(photos(next), photos(have))), len(without(photos(have), photos(next))))
}

// untouched tells a product nobody has saved nor counted since its import.
func untouched(p Product) bool {
	return p.Version == 1 && !slices.ContainsFunc(p.Variants, func(v Variant) bool { return v.TrackInventory || v.Stock != 0 })
}

// input is the product as its own form would send it back.
func (p Product) input() ProductInput {
	in := ProductInput{
		Version: p.Version, Handle: p.Handle, Title: p.Title, Tagline: p.Tagline, Description: p.Description, Highlights: p.Highlights,
		Status: p.Status, ProductType: p.ProductType, Vendor: p.Vendor, Tags: p.Tags, SEOTitle: p.SEOTitle, SEODescription: p.SEODescription,
		Options: p.Options, Media: p.Media, CollectionIDs: p.CollectionIDs,
	}
	for _, v := range p.Variants {
		variant := VariantInput{
			ID: v.ID, OptionValues: v.OptionValues, Barcode: v.Barcode, PriceCents: v.PriceCents, CompareAtCents: v.CompareAtCents, CostCents: v.CostCents,
			WeightGrams: v.WeightGrams, TrackInventory: v.TrackInventory, AllowBackorder: v.AllowBackorder,
		}
		if v.SKU != nil {
			variant.SKU = *v.SKU
		}
		in.Variants = append(in.Variants, variant)
	}
	return in
}

// replaced keeps the identity of the variants found on both sides, and the collections.
func replaced(have, want ProductInput) ProductInput {
	next := want
	next.Version, next.CollectionIDs, next.Variants = have.Version, have.CollectionIDs, slices.Clone(want.Variants)
	for i, variant := range next.Variants {
		// Nothing was counted yet: starting to track here would show everything sold out.
		next.Variants[i].TrackInventory, next.Variants[i].InitialStock = false, 0
		at := slices.IndexFunc(have.Variants, func(v VariantInput) bool { return slices.Equal(v.OptionValues, variant.OptionValues) })
		if at >= 0 {
			next.Variants[i].ID = have.Variants[at].ID
		}
	}
	return next
}

// withMissing adds the colours and photos that are not there yet, and changes nothing else.
func withMissing(have, want ProductInput) ProductInput {
	next := have
	next.Options, next.Variants, next.Media = slices.Clone(have.Options), slices.Clone(have.Variants), slices.Clone(have.Media)
	// Colours only join a product that still varies by colour alone.
	if len(next.Options) == 1 && next.Options[0].Name == want.Options[0].Name {
		color := Option{Name: next.Options[0].Name, Values: slices.Clone(next.Options[0].Values)}
		for i, value := range want.Options[0].Values {
			if slices.ContainsFunc(color.Values, func(v OptionValue) bool { return v.Name == value.Name || v.Code == value.Code }) {
				continue
			}
			color.Values = append(color.Values, value)
			variant := want.Variants[i]
			// At the product's current price, and out of stock where stock is counted.
			variant.PriceCents, variant.CompareAtCents = have.Variants[0].PriceCents, have.Variants[0].CompareAtCents
			variant.TrackInventory, variant.InitialStock = have.Variants[0].TrackInventory, 0
			next.Variants = append(next.Variants, variant)
		}
		next.Options[0] = color
	}
	for _, picture := range want.Media {
		if picture.OptionValue != "" {
			name, found := colorNamed(next.Options, want.Options[0], picture.OptionValue)
			if !found {
				continue // shown without its colour, it would appear under all of them
			}
			picture.OptionValue = name
		}
		if slices.ContainsFunc(next.Media, func(m Media) bool { return m.URL == picture.URL }) {
			continue
		}
		next.Media = append(next.Media, picture)
	}
	return next
}

// colorNamed finds a colour of the code in a product that may have renamed it.
func colorNamed(options []Option, color Option, name string) (string, bool) {
	at := slices.IndexFunc(color.Values, func(v OptionValue) bool { return v.Name == name })
	for _, option := range options {
		for _, value := range option.Values {
			if value.Name == name || (at >= 0 && value.Code == color.Values[at].Code) {
				return value.Name, true
			}
		}
	}
	return "", false
}

// same compares what the import decides.
func same(a, b ProductInput) bool {
	type variant struct {
		Values    []string
		Price     int
		CompareAt *int
	}
	text := func(p ProductInput) []byte {
		variants := make([]variant, 0, len(p.Variants))
		for _, v := range p.Variants {
			variants = append(variants, variant{v.OptionValues, v.PriceCents, v.CompareAtCents})
		}
		out, _ := json.Marshal([]any{p.Status, p.Title, p.Tagline, p.Description, p.Highlights, p.Options, variants, p.Media}) // plain data: cannot fail
		return out
	}
	return bytes.Equal(text(a), text(b))
}

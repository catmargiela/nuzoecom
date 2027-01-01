package catalog

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"slices"

	"github.com/jackc/pgx/v5"
)

// The catalog that used to be written in the storefront's code (lib/catalog/*.ts).
//
//go:embed seed.json
var seedJSON []byte

const (
	seedAuthor = "import"
	// newArrivals is the collection behind the former "new" switch of a product.
	newArrivals = "nouveautes"
)

type seedData struct {
	Colors map[string]struct {
		Name string `json:"name"`
		Hex  string `json:"hex"`
	} `json:"colors"`
	Collections []struct {
		Handle, Title, Description, Image string
	} `json:"collections"`
	Products []seedProduct `json:"products"`
}

type seedProduct struct {
	Handle, Title, ProductType, Tagline, Description string
	PriceCents                                       int
	Highlights, Collections, Colors                  []string
	Images                                           []struct{ File, Color string }
}

// override is what the former back office changed on a product (product_settings).
type override struct {
	Name, Tagline, Description *string
	Highlights                 []string
	PriceCents, CompareAtCents *int
	Stock                      *int
	Hidden                     bool
	IsNew                      *bool
}

// ImageSaver stores a picture and returns its URL.
type ImageSaver func(content []byte) (string, error)

// Seed imports the storefront's catalog, with the former back office's changes, into an
// empty one, all or nothing. It refuses to run twice.
func (s Store) Seed(ctx context.Context, imagesDir string, save ImageSaver) error {
	return pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		return Store{DB: tx}.seed(ctx, imagesDir, save)
	})
}

func (s Store) seed(ctx context.Context, imagesDir string, save ImageSaver) error {
	var used bool
	if err := s.DB.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM products) OR EXISTS (SELECT 1 FROM collections)`).Scan(&used); err != nil {
		return err
	}
	if used {
		return errors.New("the catalog is not empty: nothing was imported")
	}
	var data seedData
	if err := json.Unmarshal(seedJSON, &data); err != nil {
		return err
	}
	image := func(file string) (string, error) {
		content, err := os.ReadFile(filepath.Join(imagesDir, file))
		if err != nil {
			return "", err
		}
		return save(content)
	}
	collections := map[string]string{}
	for _, c := range data.Collections {
		url, err := image(c.Image)
		if err != nil {
			return err
		}
		saved, err := s.SaveCollection(ctx, "", CollectionInput{Handle: c.Handle, Title: c.Title, Description: c.Description, ImageURL: url, Published: true})
		if err != nil {
			return fmt.Errorf("collection %s: %w", c.Handle, err)
		}
		collections[c.Handle] = saved.ID
	}
	for _, p := range data.Products {
		in, err := s.seedInput(ctx, p, data, collections, image)
		if err == nil {
			_, err = s.CreateProduct(ctx, in, seedAuthor)
		}
		if err != nil {
			return fmt.Errorf("product %s: %w", p.Handle, err)
		}
	}
	return s.spreadCreation(ctx, data.Products)
}

// spreadCreation tells apart products created in the same instant: the storefront lists
// them by date, and would otherwise show them in any order.
func (s Store) spreadCreation(ctx context.Context, products []seedProduct) error {
	handles := make([]string, len(products))
	for i, p := range products {
		handles[i] = p.Handle
	}
	_, err := s.DB.Exec(ctx, `UPDATE products p SET created_at = created_at + array_position($1::text[], handle) * interval '1 millisecond'
		WHERE handle = ANY($1::text[]) AND EXISTS (SELECT 1 FROM products o WHERE o.created_at = p.created_at AND o.id <> p.id)`, handles)
	return err
}

// seedInput is a product of the code as the back office would have typed it.
func (s Store) seedInput(ctx context.Context, p seedProduct, data seedData, collections map[string]string, image func(string) (string, error)) (ProductInput, error) {
	changed, err := s.readOverride(ctx, p.Handle)
	if err != nil {
		return ProductInput{}, err
	}
	in := ProductInput{
		Handle: p.Handle, Title: or(changed.Name, p.Title), Tagline: or(changed.Tagline, p.Tagline), Description: or(changed.Description, p.Description),
		Highlights: p.Highlights, Status: statusActive, ProductType: p.ProductType, Vendor: "NUZO",
	}
	if changed.Highlights != nil {
		in.Highlights = changed.Highlights
	}
	if changed.Hidden {
		in.Status = statusDraft
	}
	price := or(changed.PriceCents, p.PriceCents)
	compareAt := changed.CompareAtCents
	if compareAt != nil && *compareAt <= price {
		compareAt = nil // the storefront ignored it too
	}
	color := Option{Name: "Couleur"}
	for i, code := range p.Colors {
		value := data.Colors[code]
		color.Values = append(color.Values, OptionValue{Name: value.Name, Code: code, Hex: value.Hex})
		variant := VariantInput{OptionValues: []string{value.Name}, PriceCents: price, CompareAtCents: compareAt, TrackInventory: changed.Stock != nil}
		if i == 0 && changed.Stock != nil {
			// The former stock covered all colours together: the split has to be done by hand.
			variant.InitialStock = *changed.Stock
			slog.Warn("stock imported on the first colour only, to be split", "product", p.Handle, "stock", *changed.Stock)
		}
		in.Variants = append(in.Variants, variant)
	}
	in.Options = []Option{color}
	for _, picture := range p.Images {
		url, err := image(picture.File)
		if err != nil {
			return ProductInput{}, err
		}
		in.Media = append(in.Media, Media{URL: url, Alt: in.Title, OptionValue: data.Colors[picture.Color].Name})
	}
	handles := slices.Clone(p.Collections)
	if changed.IsNew != nil {
		handles = slices.DeleteFunc(handles, func(handle string) bool { return handle == newArrivals })
		if *changed.IsNew {
			handles = append(handles, newArrivals)
		}
	}
	for _, handle := range handles {
		in.CollectionIDs = append(in.CollectionIDs, collections[handle])
	}
	return in, nil
}

func (s Store) readOverride(ctx context.Context, slug string) (override, error) {
	var o override
	err := s.DB.QueryRow(ctx, `SELECT name, tagline, description, highlights, price_cents, compare_at_cents, stock, hidden, is_new FROM product_settings WHERE slug = $1`, slug).
		Scan(&o.Name, &o.Tagline, &o.Description, &o.Highlights, &o.PriceCents, &o.CompareAtCents, &o.Stock, &o.Hidden, &o.IsNew)
	if errors.Is(err, pgx.ErrNoRows) {
		return override{}, nil
	}
	return o, err
}

func or[T any](value *T, fallback T) T {
	if value == nil {
		return fallback
	}
	return *value
}

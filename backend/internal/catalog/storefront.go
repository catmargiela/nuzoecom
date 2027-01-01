package catalog

import (
	"context"
	"net/http"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/web"
)

// Public shapes: costs, exact stock, drafts and versions never leave the back office.

// maxPublicPage keeps an anonymous request cheap.
const maxPublicPage = 48

type PublicVariant struct {
	ID             string   `json:"id"`
	OptionValues   []string `json:"optionValues"`
	PriceCents     int      `json:"priceCents"`
	CompareAtCents *int     `json:"compareAtCents"`
	Available      bool     `json:"available"`
}

type PublicProduct struct {
	ID             string          `json:"id"`
	Handle         string          `json:"handle"`
	Title          string          `json:"title"`
	Tagline        string          `json:"tagline"`
	Description    string          `json:"description"`
	Highlights     []string        `json:"highlights"`
	ProductType    string          `json:"productType"`
	Tags           []string        `json:"tags"`
	SEOTitle       string          `json:"seoTitle"`
	SEODescription string          `json:"seoDescription"`
	Options        []Option        `json:"options"`
	Variants       []PublicVariant `json:"variants"`
	Media          []Media         `json:"media"`
}

type PublicCollection struct {
	Handle      string `json:"handle" db:"handle"`
	Title       string `json:"title" db:"title"`
	Description string `json:"description" db:"description"`
	ImageURL    string `json:"imageUrl" db:"image_url"`
}

func toPublic(p Product) PublicProduct {
	variants := make([]PublicVariant, 0, len(p.Variants))
	for _, v := range p.Variants {
		variants = append(variants, PublicVariant{
			ID: v.ID, OptionValues: v.OptionValues, PriceCents: v.PriceCents, CompareAtCents: v.CompareAtCents,
			Available: !v.TrackInventory || v.AllowBackorder || v.Stock > 0,
		})
	}
	return PublicProduct{
		ID: p.ID, Handle: p.Handle, Title: p.Title, Tagline: p.Tagline, Description: p.Description, Highlights: p.Highlights,
		ProductType: p.ProductType, Tags: p.Tags, SEOTitle: p.SEOTitle, SEODescription: p.SEODescription,
		Options: p.Options, Variants: variants, Media: p.Media,
	}
}

func (s Store) publicProducts(ctx context.Context, collection string, page web.Page) (web.List[PublicProduct], error) {
	list := web.List[PublicProduct]{Items: []PublicProduct{}}
	const from = ` FROM products p
		LEFT JOIN collections c ON c.handle = $1 AND c.published
		LEFT JOIN collection_products cp ON cp.collection_id = c.id AND cp.product_id = p.id
		WHERE p.status = 'active' AND ($1 = '' OR cp.product_id IS NOT NULL)`
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+from, collection).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.DB.Query(ctx, `SELECT p.id::text`+from+` ORDER BY cp.position, p.created_at, p.id LIMIT $2 OFFSET $3`, collection, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	ids, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return list, err
	}
	products, err := loadProducts(ctx, s.DB, `id = ANY($1::uuid[]) AND status = 'active' ORDER BY array_position($1::uuid[], id)`, ids)
	if err != nil {
		return list, err
	}
	for _, product := range products {
		list.Items = append(list.Items, toPublic(product))
	}
	return list, nil
}

func (h Handler) storeProducts(w http.ResponseWriter, r *http.Request) error {
	list, err := h.Store.publicProducts(r.Context(), r.URL.Query().Get("collection"), web.PageFrom(r, maxPublicPage))
	return reply(w, http.StatusOK, list, err)
}

func (h Handler) storeProduct(w http.ResponseWriter, r *http.Request) error {
	product, err := loadProduct(r.Context(), h.Store.DB, `handle = $1 AND status = 'active'`, r.PathValue("handle"))
	if err != nil {
		return err
	}
	return reply(w, http.StatusOK, toPublic(product), nil)
}

func (h Handler) storeCollections(w http.ResponseWriter, r *http.Request) error {
	rows, err := h.Store.DB.Query(r.Context(), `SELECT handle, title, description, image_url FROM collections WHERE published ORDER BY created_at, id`)
	if err != nil {
		return err
	}
	collections, err := pgx.CollectRows(rows, pgx.RowToStructByName[PublicCollection])
	return reply(w, http.StatusOK, web.List[PublicCollection]{Items: collections, Total: len(collections)}, err)
}

package catalog

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"

	"nuzo/backend/internal/web"
)

// DB is a pool, or a transaction in which nested ones become savepoints.
type DB interface {
	querier
	Begin(ctx context.Context) (pgx.Tx, error)
	Exec(ctx context.Context, sql string, args ...any) (pgconn.CommandTag, error)
}

type Store struct{ DB DB }

type querier interface {
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
}

const productColumns = `id, handle, title, tagline, description, highlights, status, product_type, vendor,
	tags, seo_title, seo_description, options, version, created_at, updated_at`

// translate turns constraint violations a user can cause into readable answers.
func translate(err error) error {
	var pgErr *pgconn.PgError
	if !errors.As(err, &pgErr) {
		return err
	}
	switch pgErr.ConstraintName {
	case "products_handle_key", "collections_handle_key":
		return web.Invalid(map[string]string{"handle": "Cette adresse est déjà utilisée."})
	case "product_variants_sku_key":
		return web.Invalid(map[string]string{"variants": "Un SKU est déjà utilisé par une autre variante."})
	case "collection_products_collection_id_fkey":
		return web.Invalid(map[string]string{"collectionIds": "Une collection n’existe plus."})
	case "collection_products_product_id_fkey":
		return web.Invalid(map[string]string{"productIds": "Un produit n’existe plus."})
	}
	return err
}

type ProductFilter struct {
	Status       string
	Search       string
	CollectionID string
	ProductType  string
	Sort         string
}

// Sort keys come from the URL: only these fixed clauses ever reach the query.
var productSorts = map[string]string{
	"":         "p.updated_at DESC, p.id",
	"updated":  "p.updated_at DESC, p.id",
	"created":  "p.created_at DESC, p.id",
	"title":    "lower(p.title), p.id",
	"stock":    "stock, p.id",
	"-title":   "lower(p.title) DESC, p.id",
	"-stock":   "stock DESC, p.id",
	"-updated": "p.updated_at, p.id",
}

const productWhere = `
	WHERE ($1 = '' OR p.status = $1)
	  AND ($2 = '%%' OR p.title ILIKE $2 OR p.handle ILIKE $2 OR p.vendor ILIKE $2
	       OR EXISTS (SELECT 1 FROM product_variants s WHERE s.product_id = p.id AND s.sku ILIKE $2))
	  AND ($3 = '' OR EXISTS (SELECT 1 FROM collection_products cp WHERE cp.product_id = p.id AND cp.collection_id::text = $3))
	  AND ($4 = '' OR p.product_type = $4)`

func (s Store) ListProducts(ctx context.Context, filter ProductFilter, page web.Page) (web.List[ProductRow], error) {
	list := web.List[ProductRow]{}
	order, ok := productSorts[filter.Sort]
	if !ok {
		return list, web.BadRequest("Tri inconnu.")
	}
	args := []any{filter.Status, web.LikePattern(filter.Search), filter.CollectionID, filter.ProductType}
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM products p`+productWhere, args...).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.DB.Query(ctx, `
		SELECT p.id, p.handle, p.title, p.status, p.product_type, p.vendor, p.updated_at,
		       coalesce((SELECT m.url FROM product_media m WHERE m.product_id = p.id ORDER BY m.position LIMIT 1), '') AS image_url,
		       v.variant_count, v.stock, v.tracks_stock, v.min_price_cents
		FROM products p
		CROSS JOIN LATERAL (
			SELECT count(*)::int AS variant_count,
			       coalesce(sum(stock) FILTER (WHERE track_inventory), 0)::int AS stock,
			       coalesce(bool_or(track_inventory), false) AS tracks_stock,
			       coalesce(min(price_cents), 0) AS min_price_cents
			FROM product_variants WHERE product_id = p.id
		) v`+productWhere+` ORDER BY `+order+` LIMIT $5 OFFSET $6`, append(args, page.Limit, page.Offset)...)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[ProductRow])
	return list, err
}

func (s Store) GetProduct(ctx context.Context, id string) (Product, error) {
	return loadProduct(ctx, s.DB, `id = $1`, id)
}

func loadProduct(ctx context.Context, db querier, where string, arg any) (Product, error) {
	products, err := loadProducts(ctx, db, where, arg)
	if err != nil {
		return Product{}, err
	}
	if len(products) == 0 {
		return Product{}, web.NotFound("Ce produit n’existe pas ou plus.")
	}
	return products[0], nil
}

type (
	variantRow struct {
		ProductID string `db:"product_id"`
		Variant
	}
	mediaRow struct {
		ProductID string `db:"product_id"`
		Media
	}
	membershipRow struct {
		ProductID    string `db:"product_id"`
		CollectionID string `db:"collection_id"`
	}
)

// loadProducts reads products with their children in four queries, however many there are.
func loadProducts(ctx context.Context, db querier, where string, arg any) ([]Product, error) {
	products, err := collect[Product](ctx, db, `SELECT `+productColumns+` FROM products WHERE `+where, arg)
	if err != nil {
		return nil, err
	}
	ids, index := make([]string, len(products)), make(map[string]*Product, len(products))
	for i := range products {
		p := &products[i]
		p.Variants, p.Media, p.CollectionIDs = []Variant{}, []Media{}, []string{}
		ids[i], index[p.ID] = p.ID, p
	}
	variants, err := collect[variantRow](ctx, db, `SELECT product_id, id, option_values, sku, barcode, price_cents, compare_at_cents, cost_cents,
		weight_grams, track_inventory, allow_backorder, stock FROM product_variants WHERE product_id = ANY($1::uuid[]) ORDER BY position`, ids)
	if err != nil {
		return nil, err
	}
	for _, row := range variants {
		index[row.ProductID].Variants = append(index[row.ProductID].Variants, row.Variant)
	}
	media, err := collect[mediaRow](ctx, db, `SELECT product_id, url, alt, option_value FROM product_media WHERE product_id = ANY($1::uuid[]) ORDER BY position`, ids)
	if err != nil {
		return nil, err
	}
	for _, row := range media {
		index[row.ProductID].Media = append(index[row.ProductID].Media, row.Media)
	}
	memberships, err := collect[membershipRow](ctx, db, `SELECT product_id, collection_id FROM collection_products WHERE product_id = ANY($1::uuid[]) ORDER BY collection_id`, ids)
	if err != nil {
		return nil, err
	}
	for _, row := range memberships {
		index[row.ProductID].CollectionIDs = append(index[row.ProductID].CollectionIDs, row.CollectionID)
	}
	return products, nil
}

func collect[T any](ctx context.Context, db querier, sql string, args ...any) ([]T, error) {
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, pgx.RowToStructByName[T])
}

func (s Store) CreateProduct(ctx context.Context, input ProductInput, staffEmail string) (Product, error) {
	in, err := validProduct(input)
	if err != nil {
		return Product{}, err
	}
	var product Product
	err = pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		var id string
		err := tx.QueryRow(ctx, `
			INSERT INTO products (handle, title, tagline, description, highlights, status, product_type, vendor, tags, seo_title, seo_description, options)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
			in.Handle, in.Title, in.Tagline, in.Description, in.Highlights, in.Status, in.ProductType, in.Vendor,
			in.Tags, in.SEOTitle, in.SEODescription, in.Options).Scan(&id)
		if err != nil {
			return err
		}
		if err := saveChildren(ctx, tx, id, in, staffEmail); err != nil {
			return err
		}
		product, err = loadProduct(ctx, tx, `id = $1`, id)
		return err
	})
	return product, translate(err)
}

func (s Store) UpdateProduct(ctx context.Context, id string, input ProductInput, staffEmail string) (Product, error) {
	in, err := validProduct(input)
	if err != nil {
		return Product{}, err
	}
	var product Product
	err = pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		var version int
		err := tx.QueryRow(ctx, `SELECT version FROM products WHERE id = $1 FOR UPDATE`, id).Scan(&version)
		if errors.Is(err, pgx.ErrNoRows) {
			return web.NotFound("Ce produit n’existe pas ou plus.")
		}
		if err != nil {
			return err
		}
		if version != in.Version {
			return web.Conflict("Ce produit a été modifié entre-temps. Rechargez la page.")
		}
		if _, err = tx.Exec(ctx, `
			UPDATE products SET handle = $2, title = $3, tagline = $4, description = $5, highlights = $6, status = $7, product_type = $8,
				vendor = $9, tags = $10, seo_title = $11, seo_description = $12, options = $13, version = version + 1, updated_at = now()
			WHERE id = $1`,
			id, in.Handle, in.Title, in.Tagline, in.Description, in.Highlights, in.Status, in.ProductType, in.Vendor,
			in.Tags, in.SEOTitle, in.SEODescription, in.Options); err != nil {
			return err
		}
		if err := saveChildren(ctx, tx, id, in, staffEmail); err != nil {
			return err
		}
		product, err = loadProduct(ctx, tx, `id = $1`, id)
		return err
	})
	return product, translate(err)
}

func saveChildren(ctx context.Context, tx pgx.Tx, productID string, in ProductInput, staffEmail string) error {
	if err := saveVariants(ctx, tx, productID, in.Variants, staffEmail); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `DELETE FROM product_media WHERE product_id = $1`, productID); err != nil {
		return err
	}
	for i, media := range in.Media {
		if _, err := tx.Exec(ctx, `INSERT INTO product_media (product_id, position, url, alt, option_value) VALUES ($1, $2, $3, $4, $5)`,
			productID, i, media.URL, media.Alt, media.OptionValue); err != nil {
			return err
		}
	}
	return saveMemberships(ctx, tx, productID, in.CollectionIDs)
}

// saveMemberships raises the version of each collection that gains or loses the product,
// so a collection form opened before cannot undo it. Lock order everywhere: products,
// then collections, each by id.
func saveMemberships(ctx context.Context, tx pgx.Tx, productID string, collectionIDs []string) error {
	if _, err := tx.Exec(ctx, `
		SELECT id FROM collections WHERE id = ANY($1::uuid[]) OR id IN (SELECT collection_id FROM collection_products WHERE product_id = $2)
		ORDER BY id FOR UPDATE`, collectionIDs, productID); err != nil {
		return err
	}
	rows, err := tx.Query(ctx, `DELETE FROM collection_products WHERE product_id = $1 AND NOT collection_id = ANY($2::uuid[]) RETURNING collection_id::text`, productID, collectionIDs)
	if err != nil {
		return err
	}
	changed, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return err
	}
	// Collections already holding the product keep its position; new ones get it last.
	for _, collectionID := range collectionIDs {
		tag, err := tx.Exec(ctx, `
			INSERT INTO collection_products (collection_id, product_id, position)
			SELECT $1, $2, coalesce(max(position) + 1, 0) FROM collection_products WHERE collection_id = $1
			ON CONFLICT DO NOTHING`, collectionID, productID)
		if err != nil {
			return err
		}
		if tag.RowsAffected() > 0 {
			changed = append(changed, collectionID)
		}
	}
	_, err = tx.Exec(ctx, `UPDATE collections SET version = version + 1 WHERE id = ANY($1::uuid[])`, changed)
	return err
}

func saveVariants(ctx context.Context, tx pgx.Tx, productID string, variants []VariantInput, staffEmail string) error {
	// Locked by id, as a sale does (nuzo/lib/orders/stock.ts): the two cannot block each other.
	if _, err := tx.Exec(ctx, `SELECT id FROM product_variants WHERE product_id = $1 ORDER BY id FOR UPDATE`, productID); err != nil {
		return err
	}
	kept := make([]string, 0, len(variants))
	for _, variant := range variants {
		if variant.ID != "" {
			kept = append(kept, variant.ID)
		}
	}
	if _, err := tx.Exec(ctx, `DELETE FROM product_variants WHERE product_id = $1 AND NOT id = ANY($2::uuid[])`, productID, kept); err != nil {
		return err
	}
	for i, variant := range variants {
		var err error
		if variant.ID == "" {
			err = insertVariant(ctx, tx, productID, i, variant, staffEmail)
		} else {
			err = updateVariant(ctx, tx, productID, i, variant)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func insertVariant(ctx context.Context, tx pgx.Tx, productID string, position int, v VariantInput, staffEmail string) error {
	var id string
	err := tx.QueryRow(ctx, `
		INSERT INTO product_variants (product_id, position, option_values, sku, barcode, price_cents, compare_at_cents, cost_cents,
			weight_grams, track_inventory, allow_backorder, stock)
		VALUES ($1, $2, $3, nullif($4, ''), $5, $6, $7, $8, $9, $10, $11, $12) RETURNING id`,
		productID, position, v.OptionValues, v.SKU, v.Barcode, v.PriceCents, v.CompareAtCents, v.CostCents,
		v.WeightGrams, v.TrackInventory, v.AllowBackorder, v.InitialStock).Scan(&id)
	if err != nil || v.InitialStock == 0 {
		return err
	}
	_, err = logAdjustment(ctx, tx, id, v.InitialStock, v.InitialStock, "initial", "", staffEmail)
	return err
}

// updateVariant never touches the stock: a form opened before a sale must not restore it.
func updateVariant(ctx context.Context, tx pgx.Tx, productID string, position int, v VariantInput) error {
	tag, err := tx.Exec(ctx, `
		UPDATE product_variants SET position = $3, option_values = $4, sku = nullif($5, ''), barcode = $6, price_cents = $7,
			compare_at_cents = $8, cost_cents = $9, weight_grams = $10, track_inventory = $11, allow_backorder = $12, updated_at = now()
		WHERE id = $1 AND product_id = $2`,
		v.ID, productID, position, v.OptionValues, v.SKU, v.Barcode, v.PriceCents, v.CompareAtCents, v.CostCents,
		v.WeightGrams, v.TrackInventory, v.AllowBackorder)
	if err == nil && tag.RowsAffected() == 0 {
		return web.Invalid(map[string]string{"variants": "Une variante n’existe plus. Rechargez la page."})
	}
	return err
}

// BulkProducts applies one action to several products and returns how many changed.
func (s Store) BulkProducts(ctx context.Context, ids []string, action string) (int64, error) {
	c := &checker{}
	ids = c.ids("ids", ids)
	if len(ids) == 0 || len(ids) > 200 {
		c.add("ids", "Sélectionnez entre 1 et 200 produits.")
	}
	status, isStatus := map[string]string{"activate": statusActive, "draft": statusDraft, "archive": "archived"}[action]
	if !isStatus && action != "delete" {
		c.add("action", "Action inconnue.")
	}
	if err := c.err(); err != nil {
		return 0, err
	}
	if action == "delete" {
		tag, err := s.DB.Exec(ctx, `DELETE FROM products WHERE id = ANY($1::uuid[])`, ids)
		return tag.RowsAffected(), err
	}
	tag, err := s.DB.Exec(ctx, `UPDATE products SET status = $2, version = version + 1, updated_at = now() WHERE id = ANY($1::uuid[]) AND status <> $2`, ids, status)
	return tag.RowsAffected(), err
}

// DuplicateProduct copies a product as a draft, without its SKUs nor its stock.
func (s Store) DuplicateProduct(ctx context.Context, id, staffEmail string) (Product, error) {
	source, err := s.GetProduct(ctx, id)
	if err != nil {
		return Product{}, err
	}
	var suffix string
	if err := s.DB.QueryRow(ctx, `SELECT left(gen_random_uuid()::text, 6)`).Scan(&suffix); err != nil {
		return Product{}, err
	}
	// Room is left for the suffixes within the length limits.
	title, handle := []rune(source.Title), source.Handle
	copyInput := ProductInput{
		Title: string(title[:min(len(title), 240)]) + " (copie)", Handle: Slugify(handle[:min(len(handle), 85)] + "-copie-" + suffix), Status: statusDraft,
		Tagline: source.Tagline, Description: source.Description, Highlights: source.Highlights, ProductType: source.ProductType,
		Vendor: source.Vendor, Tags: source.Tags, SEOTitle: source.SEOTitle, SEODescription: source.SEODescription,
		Options: source.Options, Media: source.Media, CollectionIDs: source.CollectionIDs,
	}
	for _, v := range source.Variants {
		copyInput.Variants = append(copyInput.Variants, VariantInput{
			OptionValues: v.OptionValues, PriceCents: v.PriceCents, CompareAtCents: v.CompareAtCents, CostCents: v.CostCents,
			WeightGrams: v.WeightGrams, TrackInventory: v.TrackInventory, AllowBackorder: v.AllowBackorder,
		})
	}
	return s.CreateProduct(ctx, copyInput, staffEmail)
}

package catalog

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/web"
)

const collectionSelect = `SELECT c.id, c.handle, c.title, c.description, c.image_url, c.published, c.version, c.updated_at,
	(SELECT count(*)::int FROM collection_products cp WHERE cp.collection_id = c.id) AS product_count
	FROM collections c`

func (s Store) ListCollections(ctx context.Context, search string, page web.Page) (web.List[Collection], error) {
	list := web.List[Collection]{}
	pattern := web.LikePattern(search)
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM collections WHERE title ILIKE $1`, pattern).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.DB.Query(ctx, collectionSelect+` WHERE c.title ILIKE $1 ORDER BY lower(c.title), c.id LIMIT $2 OFFSET $3`, pattern, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Collection])
	return list, err
}

func (s Store) GetCollection(ctx context.Context, id string) (CollectionDetail, error) {
	return loadCollection(ctx, s.DB, id)
}

func loadCollection(ctx context.Context, db querier, id string) (CollectionDetail, error) {
	var detail CollectionDetail
	rows, err := db.Query(ctx, collectionSelect+` WHERE c.id = $1`, id)
	if err != nil {
		return detail, err
	}
	detail.Collection, err = pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Collection])
	if errors.Is(err, pgx.ErrNoRows) {
		return detail, web.NotFound("Cette collection n’existe pas ou plus.")
	}
	if err != nil {
		return detail, err
	}
	if rows, err = db.Query(ctx, `SELECT product_id::text FROM collection_products WHERE collection_id = $1 ORDER BY position, product_id`, id); err != nil {
		return detail, err
	}
	detail.ProductIDs, err = pgx.CollectRows(rows, pgx.RowTo[string])
	return detail, err
}

// SaveCollection creates a collection when id is empty, or replaces it. Products that join
// or leave it get a new version, so a product form opened before cannot undo the change.
func (s Store) SaveCollection(ctx context.Context, id string, input CollectionInput) (CollectionDetail, error) {
	var detail CollectionDetail
	in, err := validCollection(input)
	if err != nil {
		return detail, err
	}
	err = pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		// Products first, then the collection: the lock order of saveMemberships.
		if _, err := tx.Exec(ctx, `
			SELECT id FROM products WHERE id = ANY($1::uuid[]) OR id IN (SELECT product_id FROM collection_products WHERE collection_id::text = $2)
			ORDER BY id FOR UPDATE`, in.ProductIDs, id); err != nil {
			return err
		}
		saved, err := writeCollection(ctx, tx, id, in)
		if err != nil {
			return err
		}
		rows, err := tx.Query(ctx, `DELETE FROM collection_products WHERE collection_id = $1 RETURNING product_id::text`, saved)
		if err != nil {
			return err
		}
		before, err := pgx.CollectRows(rows, pgx.RowTo[string])
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
			INSERT INTO collection_products (collection_id, product_id, position)
			SELECT $1, product_id, ordinality FROM unnest($2::uuid[]) WITH ORDINALITY AS t (product_id, ordinality)`, saved, in.ProductIDs); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `UPDATE products SET version = version + 1 WHERE (id = ANY($1::uuid[])) <> (id = ANY($2::uuid[]))`, before, in.ProductIDs); err != nil {
			return err
		}
		detail, err = loadCollection(ctx, tx, saved)
		return err
	})
	return detail, translate(err)
}

func writeCollection(ctx context.Context, tx pgx.Tx, id string, in CollectionInput) (string, error) {
	if id == "" {
		err := tx.QueryRow(ctx, `INSERT INTO collections (handle, title, description, image_url, published) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
			in.Handle, in.Title, in.Description, in.ImageURL, in.Published).Scan(&id)
		return id, err
	}
	var version int
	err := tx.QueryRow(ctx, `SELECT version FROM collections WHERE id = $1 FOR UPDATE`, id).Scan(&version)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", web.NotFound("Cette collection n’existe pas ou plus.")
	}
	if err != nil {
		return "", err
	}
	if version != in.Version {
		return "", web.Conflict("Cette collection a été modifiée entre-temps. Rechargez la page.")
	}
	_, err = tx.Exec(ctx, `UPDATE collections SET handle = $2, title = $3, description = $4, image_url = $5, published = $6, version = version + 1, updated_at = now() WHERE id = $1`,
		id, in.Handle, in.Title, in.Description, in.ImageURL, in.Published)
	return id, err
}

func (s Store) DeleteCollection(ctx context.Context, id string) error {
	tag, err := s.DB.Exec(ctx, `DELETE FROM collections WHERE id = $1`, id)
	if err == nil && tag.RowsAffected() == 0 {
		return web.NotFound("Cette collection n’existe pas ou plus.")
	}
	return err
}

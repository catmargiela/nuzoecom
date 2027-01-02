package catalog

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"

	"nuzo/backend/internal/web"
)

const inventoryFrom = ` FROM product_variants v JOIN products p ON p.id = v.product_id
	WHERE p.status <> 'archived' AND ($1 = '%%' OR p.title ILIKE $1 OR v.sku ILIKE $1)
	  AND ($2 < 0 OR (v.track_inventory AND v.stock <= $2))`

// ListInventory lists variants; maxStock >= 0 keeps only tracked ones at or below it.
func (s Store) ListInventory(ctx context.Context, search string, maxStock int, page web.Page) (web.List[InventoryRow], error) {
	list := web.List[InventoryRow]{}
	pattern := web.LikePattern(search)
	if err := s.DB.QueryRow(ctx, `SELECT count(*)`+inventoryFrom, pattern, maxStock).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.DB.Query(ctx, `SELECT v.id AS variant_id, p.id AS product_id, p.title AS product_title, v.option_values, v.sku,
		v.track_inventory, v.allow_backorder, v.stock`+inventoryFrom+` ORDER BY lower(p.title), p.id, v.position LIMIT $3 OFFSET $4`,
		pattern, maxStock, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[InventoryRow])
	return list, err
}

// AdjustStock changes a variant's stock and logs it; the row lock keeps both in step.
func (s Store) AdjustStock(ctx context.Context, input AdjustmentInput, staffEmail string) (Adjustment, error) {
	in, err := validAdjustment(input)
	if err != nil {
		return Adjustment{}, err
	}
	var adjustment Adjustment
	err = pgx.BeginFunc(ctx, s.DB, func(tx pgx.Tx) error {
		var stock int
		err := tx.QueryRow(ctx, `SELECT stock FROM product_variants WHERE id = $1 FOR UPDATE`, in.VariantID).Scan(&stock)
		if errors.Is(err, pgx.ErrNoRows) {
			return web.NotFound("Cette variante n’existe pas ou plus.")
		}
		if err != nil {
			return err
		}
		delta := in.Quantity
		if in.Mode == "set" {
			delta = in.Quantity - stock
		}
		if delta == 0 {
			return web.Invalid(map[string]string{"quantity": "Le stock ne change pas."})
		}
		// Raising an oversold stock is fine even while it stays negative.
		if after := stock + delta; (delta < 0 && after < 0) || after > maxStock {
			return web.Invalid(map[string]string{"quantity": "Le stock obtenu est invalide."})
		}
		adjustment, err = changeStock(ctx, tx, in.VariantID, delta, stock+delta, in.Reason, in.Note, staffEmail)
		return err
	})
	return adjustment, err
}

// changeStock expects the variant to be locked and after to follow from its stock.
func changeStock(ctx context.Context, tx pgx.Tx, variantID string, delta, after int, reason, note, staffEmail string) (Adjustment, error) {
	if _, err := tx.Exec(ctx, `UPDATE product_variants SET stock = $2, updated_at = now() WHERE id = $1`, variantID, after); err != nil {
		return Adjustment{}, err
	}
	return logAdjustment(ctx, tx, variantID, delta, after, reason, note, staffEmail)
}

// logAdjustment also copies the names: the history stays readable once the variant is gone.
func logAdjustment(ctx context.Context, tx pgx.Tx, variantID string, delta, after int, reason, note, staffEmail string) (Adjustment, error) {
	rows, err := tx.Query(ctx, `
		INSERT INTO inventory_adjustments (variant_id, product_title, variant_title, delta, stock_after, reason, note, staff_email)
		SELECT v.id, p.title, array_to_string(v.option_values, ' / '), $2, $3, $4, $5, $6
		FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = $1
		RETURNING id, delta, stock_after, reason, note, staff_email, created_at`,
		variantID, delta, after, reason, note, staffEmail)
	if err != nil {
		return Adjustment{}, err
	}
	return pgx.CollectExactlyOneRow(rows, pgx.RowToStructByName[Adjustment])
}

func (s Store) ListAdjustments(ctx context.Context, variantID string, page web.Page) (web.List[Adjustment], error) {
	list := web.List[Adjustment]{}
	if err := s.DB.QueryRow(ctx, `SELECT count(*) FROM inventory_adjustments WHERE variant_id = $1`, variantID).Scan(&list.Total); err != nil {
		return list, err
	}
	rows, err := s.DB.Query(ctx, `SELECT id, delta, stock_after, reason, note, staff_email, created_at
		FROM inventory_adjustments WHERE variant_id = $1 ORDER BY id DESC LIMIT $2 OFFSET $3`, variantID, page.Limit, page.Offset)
	if err != nil {
		return list, err
	}
	list.Items, err = pgx.CollectRows(rows, pgx.RowToStructByName[Adjustment])
	return list, err
}

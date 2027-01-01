-- The history outlives the variant: no foreign key, and enough text to read it alone.
ALTER TABLE inventory_adjustments DROP CONSTRAINT inventory_adjustments_variant_id_fkey;
ALTER TABLE inventory_adjustments ADD COLUMN product_title text NOT NULL DEFAULT '';
ALTER TABLE inventory_adjustments ADD COLUMN variant_title text NOT NULL DEFAULT '';
UPDATE inventory_adjustments a SET product_title = p.title, variant_title = array_to_string(v.option_values, ' / ')
FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = a.variant_id;

-- As on products: raised on every save and whenever a product joins or leaves.
ALTER TABLE collections ADD COLUMN version integer NOT NULL DEFAULT 1;

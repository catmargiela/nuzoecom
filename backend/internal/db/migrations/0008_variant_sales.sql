-- Sales now come off product_variants instead of product_settings.
-- No foreign key: the order outlives the variant.
ALTER TABLE order_items ADD COLUMN variant_id uuid;
-- True when the sale was taken off tracked stock: only then does a cancellation give units back.
ALTER TABLE order_items ADD COLUMN stock_taken boolean NOT NULL DEFAULT false;

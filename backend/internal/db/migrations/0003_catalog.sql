CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL CONSTRAINT products_handle_key UNIQUE,
  title text NOT NULL,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  highlights text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  product_type text NOT NULL DEFAULT '',
  vendor text NOT NULL DEFAULT '',
  tags text[] NOT NULL DEFAULT '{}',
  seo_title text NOT NULL DEFAULT '',
  seo_description text NOT NULL DEFAULT '',
  -- [{"name": "Couleur", "values": [{"name": "Rose poudré", "code": "rose", "hex": "#B37770"}]}]
  options jsonb NOT NULL DEFAULT '[]',
  -- Raised on every save, so two open tabs cannot overwrite each other.
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_status_idx ON products (status, updated_at DESC);

CREATE TABLE product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  position integer NOT NULL,
  -- One value name per product option, in the same order.
  option_values text[] NOT NULL DEFAULT '{}',
  sku text CONSTRAINT product_variants_sku_key UNIQUE DEFERRABLE INITIALLY DEFERRED,
  barcode text NOT NULL DEFAULT '',
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  compare_at_cents integer CHECK (compare_at_cents > price_cents),
  cost_cents integer CHECK (cost_cents >= 0),
  weight_grams integer NOT NULL DEFAULT 0 CHECK (weight_grams >= 0),
  track_inventory boolean NOT NULL DEFAULT true,
  allow_backorder boolean NOT NULL DEFAULT false,
  stock integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- Deferred: a save may swap values between variants.
  CONSTRAINT product_variants_options_key UNIQUE (product_id, option_values) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE product_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  position integer NOT NULL,
  url text NOT NULL,
  alt text NOT NULL DEFAULT '',
  -- Shown when this option value is picked (a colour); empty for every variant.
  option_value text NOT NULL DEFAULT ''
);
CREATE INDEX product_media_product_idx ON product_media (product_id, position);

CREATE TABLE collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  handle text NOT NULL CONSTRAINT collections_handle_key UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  published boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE collection_products (
  collection_id uuid NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES products (id) ON DELETE CASCADE,
  position integer NOT NULL,
  PRIMARY KEY (collection_id, product_id)
);
CREATE INDEX collection_products_product_idx ON collection_products (product_id);

-- Append-only history of every stock change.
CREATE TABLE inventory_adjustments (
  id bigserial PRIMARY KEY,
  variant_id uuid NOT NULL REFERENCES product_variants (id) ON DELETE CASCADE,
  delta integer NOT NULL,
  stock_after integer NOT NULL,
  reason text NOT NULL,
  note text NOT NULL DEFAULT '',
  staff_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inventory_adjustments_variant_idx ON inventory_adjustments (variant_id, id DESC);

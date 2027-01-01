-- What the shop's owner can change without a deployment; always exactly one row.
CREATE TABLE shop_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  contact_email text NOT NULL,
  shipping_cents integer NOT NULL CHECK (shipping_cents >= 0),
  -- Null: shipping is never free without a discount code.
  free_shipping_from_cents integer CHECK (free_shipping_from_cents > 0),
  delivery_min_days integer NOT NULL CHECK (delivery_min_days > 0),
  delivery_max_days integer NOT NULL CHECK (delivery_max_days >= delivery_min_days),
  announcements text[] NOT NULL,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- The values the storefront had in its code (nuzo/lib/site.ts).
INSERT INTO shop_settings (contact_email, shipping_cents, delivery_min_days, delivery_max_days, announcements)
VALUES ('nuzo.contact@gmail.com', 490, 7, 15, ARRAY['Livraison suivie en 7 à 15 jours ouvrés', 'Retours sous 14 jours après réception', 'Paiement 100 % sécurisé']);

CREATE TABLE discounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(code)),
  kind text NOT NULL CHECK (kind IN ('percentage', 'fixed_amount', 'free_shipping')),
  -- Percent, cents, or 0 for free shipping.
  value integer NOT NULL CHECK (CASE kind WHEN 'percentage' THEN value BETWEEN 1 AND 100 WHEN 'fixed_amount' THEN value > 0 ELSE value = 0 END),
  min_subtotal_cents integer CHECK (min_subtotal_cents > 0),
  usage_limit integer CHECK (usage_limit > 0),
  once_per_customer boolean NOT NULL DEFAULT false,
  enabled boolean NOT NULL DEFAULT true,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz CHECK (ends_at > starts_at),
  version integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- No foreign key: a code deleted while a customer pays must not lose the order.
ALTER TABLE orders ADD COLUMN discount_id uuid;
ALTER TABLE orders ADD COLUMN discount_code text;
ALTER TABLE orders ADD COLUMN discount_cents integer NOT NULL DEFAULT 0 CHECK (discount_cents >= 0);
CREATE INDEX orders_discount_idx ON orders (discount_id) WHERE discount_id IS NOT NULL;

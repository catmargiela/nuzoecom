-- One row per refund asked from the back office, written before Stripe is called.
CREATE TABLE refunds (
  -- Chosen by the caller: sending the same request twice refunds once.
  id uuid PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES orders (id),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  -- requested: Stripe's answer is not known yet. processing: accepted, not settled.
  status text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested', 'processing', 'succeeded', 'failed')),
  stripe_refund_id text UNIQUE,
  -- Short code when it failed, never a message.
  error_code text NOT NULL DEFAULT '',
  note text NOT NULL DEFAULT '',
  staff_email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX refunds_order_idx ON refunds (order_id, created_at);

-- Who moved the order; null when it was the customer or a payment.
ALTER TABLE order_events ADD COLUMN staff_email text;

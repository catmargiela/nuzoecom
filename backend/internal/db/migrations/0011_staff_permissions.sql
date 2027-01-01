-- Existing accounts keep every right; new ones get what they are given.
ALTER TABLE staff_users ADD COLUMN owner boolean NOT NULL DEFAULT true;
ALTER TABLE staff_users ALTER COLUMN owner SET DEFAULT false;
-- One that was closed must not come back with every right.
UPDATE staff_users SET owner = false WHERE disabled;
-- Unused for an owner. Same list as internal/staff/permissions.go.
ALTER TABLE staff_users ADD COLUMN permissions text[] NOT NULL DEFAULT '{}'
  CHECK (permissions <@ ARRAY['orders', 'refunds', 'products', 'customers', 'discounts', 'analytics', 'settings']);

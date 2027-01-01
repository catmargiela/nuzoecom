-- The storefront recognises a back-office session by a second token, derived from the first one.
-- Only its SHA-256 is stored; it opens nothing in the back office.
ALTER TABLE staff_sessions ADD COLUMN shop_token_hash bytea UNIQUE;

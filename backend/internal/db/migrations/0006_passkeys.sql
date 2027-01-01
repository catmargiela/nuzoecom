-- A passkey is asked for after the password. Reset together with the password, from the command line.
CREATE TABLE staff_passkeys (
  id bytea PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES staff_users (id) ON DELETE CASCADE,
  -- The library's own record: public key, flags and signature counter.
  credential jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX staff_passkeys_staff_idx ON staff_passkeys (staff_id);

-- Sign-ins whose password was right and whose passkey is awaited.
CREATE TABLE staff_logins (
  token_hash bytea PRIMARY KEY,
  staff_id uuid NOT NULL REFERENCES staff_users (id) ON DELETE CASCADE,
  ceremony jsonb NOT NULL,
  registering boolean NOT NULL,
  expires_at timestamptz NOT NULL
);

-- Opened with a password alone.
DELETE FROM staff_sessions;

-- Private note of the back office about a customer, account or guest, known by e-mail.
CREATE TABLE customer_notes (
  email text PRIMARY KEY,
  note text NOT NULL,
  staff_email text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Answers to messages now also leave by e-mail.
ALTER TYPE email_kind ADD VALUE IF NOT EXISTS 'support_reply';

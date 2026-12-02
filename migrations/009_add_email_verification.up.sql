-- 009 up: email verification and password reset (Week 11, task 5; ddd.md "Email verification and
-- password reset (implemented)").
--
-- users.email_verified_at: when the person proved they own their email (opened the link we sent).
-- NULL = not verified yet: login refuses them (after the password is checked) until they verify.
ALTER TABLE users ADD COLUMN email_verified_at timestamptz;

-- Everyone who exists before this migration (seeded users, admins, earlier sign-ups) counts as
-- verified, so nobody is locked out by it.
UPDATE users SET email_verified_at = now();

-- One row per link we email: verify an email (valid 24 h) or reset a password (valid 1 h).
-- Only the SHA-256 hash of the token is stored (64 hex characters); the token itself exists only in
-- the email's link, so a copy of this table can't be used to verify or reset anyone.
CREATE TABLE email_tokens (
  id         bigint      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  -- deleting a user deletes their tokens
  user_id    bigint      NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose    text        NOT NULL CONSTRAINT email_tokens_purpose_check CHECK (purpose IN ('verify_email', 'reset_password')),
  token_hash text        NOT NULL CONSTRAINT email_tokens_token_hash_key UNIQUE
                         CONSTRAINT email_tokens_token_hash_check CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  -- set when the link is used: one use only
  used_at    timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- "This user's tokens" (cancelling the older ones) and a fast CASCADE when a user is deleted
CREATE INDEX email_tokens_user_id_idx ON email_tokens (user_id);

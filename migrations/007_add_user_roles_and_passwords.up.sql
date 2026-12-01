-- 007 up: users get a role, a password hash and a graduation year, and an email can belong to only
-- one account (Week 10, ddd.md "Users, roles and permissions" → "Planned columns (migration 007)").
-- Migrations 001–005 are not edited. 006 is reserved for the job posting details (ddd.md); the
-- runner (scripts/migrate.mjs) applies every migration that hasn't run yet, in name order, so 006
-- can still be added later: it changes only job_postings, so the order between them doesn't matter.

-- 1. The role. Every existing user becomes a graduate through the default. "guest" is not a value:
--    a guest is someone who isn't logged in, and isn't stored.
ALTER TABLE users
  ADD COLUMN role text NOT NULL DEFAULT 'graduate'
    CONSTRAINT users_role_check CHECK (role IN ('graduate', 'admin'));

-- 2. The password hash (bcrypt: the salt is stored inside the hash), never the password itself.
--    NULL = no password yet: existing users can't log in until they get one (ddd.md, question 40).
ALTER TABLE users
  ADD COLUMN password_hash text;

-- 3. The graduation year, optional. The upper limit is the current year + 1 (someone graduating
--    next year can already sign up). The limit only grows with time, so a stored year never
--    becomes invalid. The Model checks the same range first, with a clear message.
ALTER TABLE users
  ADD COLUMN graduation_year integer
    CONSTRAINT users_graduation_year_check
    CHECK (graduation_year BETWEEN 1950 AND extract(year FROM now())::integer + 1);

-- 4. One account per email, in any letter case. Stop with the ids if two users already share an
--    email, instead of choosing which one to change. Empty emails ("" is stored by the edit form
--    when the field is cleared) and NULL emails don't count: they aren't an address.
DO $$
DECLARE
  duplicates text;
BEGIN
  SELECT string_agg(format('%s (ids %s)', email_key, ids), '; ')
    INTO duplicates
    FROM (
      SELECT lower(email) AS email_key, string_agg(id::text, ', ' ORDER BY id) AS ids
        FROM users
       WHERE btrim(email) <> ''
       GROUP BY lower(email)
      HAVING count(*) > 1
    ) AS shared;

  IF duplicates IS NOT NULL THEN
    RAISE EXCEPTION 'Some users share an email, so it can''t be made unique: %. Change or clear those emails, then run the migration again.', duplicates;
  END IF;
END
$$;

CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email)) WHERE btrim(email) <> '';

-- 5. role, password and password_hash have never been real dynamic fields: the API used to store
--    them in extra like any unknown field. Remove them so they don't look like real values.
UPDATE users
   SET extra = extra - 'role' - 'password' - 'password_hash',
       updated_at = now()
 WHERE extra ?| ARRAY['role', 'password', 'password_hash'];

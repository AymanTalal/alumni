-- 007 down: undo 007_add_user_roles_and_passwords.up.sql. Drops the email index and the three
-- columns (their CHECK constraints go with them). The roles, password hashes and graduation years
-- are lost. The role / password keys removed from extra are not put back.

DROP INDEX users_email_lower_key;

ALTER TABLE users
  DROP COLUMN graduation_year,
  DROP COLUMN password_hash,
  DROP COLUMN role;

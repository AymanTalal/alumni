-- 009 down: removes the email tokens and the verified date (every emailed link stops working, and
-- nobody is "unverified" any more).
DROP TABLE email_tokens;
ALTER TABLE users DROP COLUMN email_verified_at;

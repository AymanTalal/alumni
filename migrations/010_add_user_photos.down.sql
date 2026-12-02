-- 010 down: removes the profile photo columns (everyone shows their initials again). The photos stay
-- in the Cloudinary account until they are deleted there (Media Library → iu-alumni/avatars).
ALTER TABLE users DROP CONSTRAINT users_photo_url_https_check;
ALTER TABLE users DROP CONSTRAINT users_photo_both_or_neither_check;
ALTER TABLE users DROP COLUMN photo_public_id;
ALTER TABLE users DROP COLUMN photo_url;

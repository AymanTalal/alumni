-- 010 up: profile photos (Week 11, the image service; ddd.md "Profile photos (implemented)").
--
-- users.photo_url: the photo's public address at Cloudinary (https://res.cloudinary.com/…), shown by
-- the avatar everywhere. NULL = no photo: the avatar shows the initials.
-- users.photo_public_id: Cloudinary's name for that photo, needed to remove it (after a new photo
-- replaced it, or "Remove photo"). Never shown and never returned by the API.
-- Both are set together and cleared together.
ALTER TABLE users ADD COLUMN photo_url text;
ALTER TABLE users ADD COLUMN photo_public_id text;

ALTER TABLE users ADD CONSTRAINT users_photo_both_or_neither_check
  CHECK ((photo_url IS NULL) = (photo_public_id IS NULL));
ALTER TABLE users ADD CONSTRAINT users_photo_url_https_check
  CHECK (photo_url IS NULL OR photo_url LIKE 'https://%');

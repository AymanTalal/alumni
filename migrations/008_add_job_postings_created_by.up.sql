-- 008 up: a job posting has an OWNER again — the user who posted it (Week 10, decided by the
-- professor; ddd.md "Job posting ownership" and "Planned owner column (migration 008)").
-- This reverses part of migration 004's design ("no owner") with a NEW migration: 003 and 004 are
-- not edited. Unlike 003's user_id (NOT NULL, ON DELETE CASCADE), the owner is optional and the
-- delete rule is SET NULL: deleting a user keeps their postings and the applications made to them.

ALTER TABLE job_postings
  ADD COLUMN created_by bigint
    CONSTRAINT job_postings_created_by_fkey REFERENCES users (id) ON DELETE SET NULL;

-- "All postings of user X", and a fast SET NULL when a user is deleted (PostgreSQL doesn't index
-- foreign keys by itself)
CREATE INDEX job_postings_created_by_idx ON job_postings (created_by);

-- Existing postings keep created_by = NULL: owned by no one ("No owner"), so only an admin may
-- edit or delete them. The old owners from migration 003 were dropped by 004 and can't be restored.

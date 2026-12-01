-- 008 down: undo 008_add_job_postings_created_by.up.sql. Drops the index and the owner column
-- (its foreign key goes with it). The postings themselves are kept; who owned them is lost.

DROP INDEX job_postings_created_by_idx;

ALTER TABLE job_postings
  DROP COLUMN created_by;

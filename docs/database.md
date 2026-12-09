# Database

PostgreSQL 17 (`postgres:17-alpine`) in Docker; the app uses plain parameterized SQL through `pg` (`lib/db.ts`), no ORM. Table and field design: [../ddd.md](../ddd.md). Data-layer change → update `ddd.md` and this file in the same piece of work.

## Database service

| Setting | Default |
|---|---|
| Host (from your machine / from the app container) | `localhost` / `db` |
| Port · User · Password · Database | `5432` · `alumni` · `alumni_dev_password` · `alumni` |
| `DATABASE_URL` (app container) | `postgresql://alumni:alumni_dev_password@db:5432/alumni` |

Local development values only; copy `.env.example` to `.env` to change them. Data lives in the named volume `pgdata`, which survives `docker compose down`.

```bash
docker compose exec db psql -U alumni -d alumni          # SQL prompt (or pgAdmin/DBeaver on localhost:5432)
docker compose exec db psql -U alumni -d alumni -c "\dt" # list the tables
```

If port 5432 is taken, remove the `ports` lines of the `db` service in `docker-compose.yml`.

**SSL** (Week 12): local Docker uses none. A hosted database may need it: `?sslmode=require` in `DATABASE_URL` (or `DATABASE_SSL=true`) → encrypted, certificate not checked (libpq's "require"); `sslmode=verify-full` (or `DATABASE_SSL=verify`) → certificate checked too. Render's **internal** URL (what `render.yaml` gives the app) needs none; its **external** URL (psql from your machine) needs `sslmode=require`. One rule for the app (`connectionOptions` in `lib/db.ts`) and the scripts (`scripts/lib/database.mjs`). A connection attempt gives up after 5 s (app) / 10 s (scripts).

> ⚠️ **`docker compose down -v` deletes the database volume** (every table and row). Use plain `docker compose down`.

Env variables used by the data layer: `POSTGRES_*`, `DATABASE_URL`, `SEED_USER_PASSWORD` (the seed), `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` (`seed:admin`) — placeholders in `.env.example`.

## 🧱 Migrations

A **migration** is a numbered plain-SQL file that changes the structure; each has a `down` file that undoes it. The runner `scripts/migrate.mjs` records applied migrations by name in `schema_migrations`, runs each in a transaction (all or nothing), and prints "No pending migrations." when there is nothing new. Gaps are safe (it applies every file that hasn't run). **The production container runs `migrate up` every time it starts**, before the app (`scripts/start.sh`; [deploy.md](deploy.md)); a failed migration stops the container with the reason. A PostgreSQL advisory lock (`pg_advisory_lock`) lets only one runner work at a time, so two containers starting together (a deploy) can't run the same migration twice.

| Migration | What it does |
|---|---|
| `001_create_users` | `users` table |
| `002_create_announcements` | `announcements` table + newest-first index |
| `003_create_job_postings` | `job_postings` with `user_id` → `users.id` (`ON DELETE CASCADE`) + index |
| `004_drop_job_postings_user_id` | Removes `job_postings.user_id` (FK and index too): users and postings are linked only through `applications`. ⚠️ Permanently deletes who created each existing posting; `down` re-adds the column nullable and empty |
| `005_create_applications` | Join table users ↔ postings (many-to-many): `user_id`, `job_posting_id` both `ON DELETE CASCADE`; `status` (`pending` default / `accepted` / `rejected`); `UNIQUE (user_id, job_posting_id)`; an index per FK (ddd.md) |
| `007_add_user_roles_and_passwords` | On `users`: `role` (`NOT NULL`, default `'graduate'`, `CHECK` graduate/admin), `password_hash` (nullable), `graduation_year` (nullable, `CHECK` 1950 to next year); unique index on `lower(email)` (empty emails excluded; **stops with the list of ids** if two users already share an email); removes `role`/`password`/`password_hash` keys from `extra`. `down` drops the index and columns |
| `008_add_job_postings_created_by` | Owner again (decided by the professor): `job_postings.created_by` → `users.id`, nullable, `ON DELETE SET NULL`, index `job_postings_created_by_idx`; existing postings get `NULL` ("No owner": only an admin may edit). Reverses part of 004's design with a new migration. `down` drops index and column |
| `009_add_email_verification` | `users.email_verified_at` (nullable `timestamptz`; every existing user set to `now()`, so nobody is locked out) and table `email_tokens`: `id`, `user_id` → `users.id` (`ON DELETE CASCADE`), `purpose` (`CHECK` `verify_email` / `reset_password`), `token_hash` (`UNIQUE`, `CHECK` 64 hex = SHA-256), `expires_at`, `used_at`, `created_at`; index `email_tokens_user_id_idx`. `down` drops the table and the column |
| `010_add_user_photos` | Profile photos: `users.photo_url` (`text`, nullable; the Cloudinary address, `CHECK` starts with `https://`) and `users.photo_public_id` (`text`, nullable; Cloudinary's name for the photo, never returned); `CHECK` both set or both empty. Nobody has a photo after it (initials). `down` drops the checks and both columns (the files stay in Cloudinary until deleted there) |

**`006` is reserved** for the planned job posting details ([../ddd.md](../ddd.md#planned-columns-migration-006)).

```bash
docker compose up --build                       # runs the `migrate` service automatically, then starts the app
docker compose run --rm migrate                 # by hand, inside Docker
npm run migrate                                 # from your machine (needs the db and DATABASE_URL from .env)
npm run migrate:down                            # roll back the latest one (runs its .down.sql); again = one more
docker compose run --rm migrate npm run migrate:down   # the same inside Docker
```

⚠️ Rolling back a `create table` migration deletes the table and its data.

**Adding a migration:** take the next number and a short name (`006_add_users_phone`); create `migrations/<name>.up.sql` and `.down.sql`; run `npm run migrate` (or `docker compose up --build` so the file is in the image); add a row to the table above. **Never edit an applied migration — add a new one.**

## 🌱 Factories and Seeding

A **factory** builds one realistic sample record (plain objects, never touching the database); the **seed** uses them to fill an empty database. Plain SQL through `pg`.

```
scripts/
├── seed.mjs                    # one transaction, parameterized queries
├── seed-admin.mjs              # npm run seed:admin
├── lib/database.mjs            # reads DATABASE_URL, connects, clear errors
└── factories/{userFactory,announcementFactory,jobPostingFactory}.mjs   # makeX(overrides?), makeXs(count, overrides?)
```

- Values come from built-in lists (Turkish names, departments, domains, titles, companies) picked **in order with a counter**, so every seed produces the same data; emails contain the user's number (unique). Job postings follow the Model's rules (non-blank `title` and `company`, each ≤ 200 characters) and, seeded with the users, each gets a seeded user as owner (`created_by`).
- **Seeds:** 10 users, 8 announcements, 10 job postings (no applications, no admin). Every seeded user is a graduate with the bcrypt hash of `SEED_USER_PASSWORD` (without it, no password) and a **verified** email (`email_verified_at = now()`); two of three get a `graduation_year`. `seed:admin` also marks the admin's email verified.
- **Safe to run again:** if `users` or `announcements` has rows it skips both; `job_postings` is checked on its own. Nothing empty → prints "Already seeded … Use --fresh to reset". Refuses `NODE_ENV=production`; tells you to migrate first if tables are missing. The Docker `seed` service is in the `seed` profile, so `docker compose up` never seeds.

```bash
docker compose --profile seed run --rm seed                      # from Docker (db running)
npm run seed                                                     # from your machine
npm run seed:fresh   # or: docker compose --profile seed run --rm seed npm run seed:fresh
```

> ⚠️ `--fresh` runs `TRUNCATE users, announcements, job_postings RESTART IDENTITY CASCADE`: deletes ALL users, announcements, postings **and applications**, and restarts the ids at 1. It never touches `schema_migrations` or drops tables.

After seeding, data shows in `/users`, `/announcements`, `/jobs`, `GET /api/users|announcements|jobs` and `psql`.

## 🧪 The Forgetting Test

Checks what happens to data when the app container is removed and started again. First run in Week 5 **before** the database (to show why one was needed), now with PostgreSQL.

```bash
docker compose up --build
curl -X POST http://localhost:3000/api/users -F name=Ayman    # or the form at /users/new (login as admin: POST /api/users needs a token)
curl http://localhost:3000/api/users                          # the record is there
docker compose down && docker compose up
curl http://localhost:3000/api/users                          # check again
```

- **Before (in memory):** the list came back empty (`[]`): users and announcements lived in an in-memory array in `lib/models/`, `docker compose down` removed the container and the memory, and the `app` service has no volume. That is why a real database was added.
- **Now (PostgreSQL):** the record is **still there**: the Models store everything in PostgreSQL and the files live in the `pgdata` volume, which `docker compose down` keeps (only `down -v` deletes it).

Results: _(to be filled in after running the test)_

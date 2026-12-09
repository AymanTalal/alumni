# 🎓 IU Alumni

> **Every IU graduate, one step away.** A web platform that connects a university with its graduates — a semester-long project for the Web Programming course (YBSB3001), built week by week, with the goal of being adopted as the university's official alumni tracking system.

## 📖 About

Universities lose touch with graduates soon after they leave campus. IU Alumni gives the school a searchable record of its alumni, lets graduates keep their profile up to date and post and apply to jobs, and gives admins one place to manage it all. This repository documents the build from day one: architecture, weekly progress and the reasoning behind it.

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js](https://nextjs.org/) 16 (App Router), TypeScript — frontend and API routes |
| Styling | Tailwind CSS 4 (design tokens in `app/globals.css`) |
| Database | [PostgreSQL](https://www.postgresql.org/) 17 in Docker; plain SQL through [`pg`](https://node-postgres.com/) (`lib/db.ts`), no ORM |
| Migrations | Plain SQL files in `migrations/`, run by `scripts/migrate.mjs` |
| Auth | JWT (`jose`, HS256), bcrypt (`bcryptjs`), httpOnly cookie |
| Mail | SMTP through `nodemailer` (Mailtrap / Brevo, only `.env` changes) |
| API docs | Swagger UI (OpenAPI 3) at `/api/swagger` |
| Containers | Docker + Docker Compose — `docker compose up` starts everything |

## ✨ Features by week

- [x] **Week 2 — Routing:** static pages, plain-text routes (`/hello`, `/sum`) and dynamic routes
- [x] **Week 3 — REST API:** CRUD for users under `/api/users`, `/api/health`, Swagger docs
- [x] **Week 4 — MVC:** Model, controllers, views and Server-Action pages for users, then announcements
- [x] **Week 5 — Docker and database:** one-command start, PostgreSQL with a named volume, migrations, factories and seeding ([the forgetting test](docs/database.md#-the-forgetting-test))
- [x] **Week 6 — Jobs and applications:** job postings and the many-to-many `applications` table (migrations 003–005), their APIs and pages, the shared UI and the İstanbul Üniversitesi design tokens
- [x] **Week 7 — Middleware:** logger, error handler (5xx, `logs/error.log`), 404 guard, one 404 shape, 404/500 pages, 308 redirects ([middleware](docs/middleware.md))
- [x] **Week 9 — Brand and design:** brand kit, design references, redesigned views as one system ([BRAND.md](BRAND.md), [DESIGN.md](DESIGN.md), [design](docs/design.md))
- [x] **Week 10 — Authentication:** sign-up, login (JWT), roles guest/graduate/admin, auth middleware (401/403), job owners (migrations 007–008), admin panel, menus by role, personal pages ([auth](docs/auth.md))
- [x] **Week 11 — Services:** layers documented; mail service (`sendMail`, `checkMail`, `/api/health` mail check), admin Mail page, email verification and password reset (migration 009), Cloudflare Turnstile bot check, profile photos with Cloudinary (migration 010) ([services](docs/services.md), [auth](docs/auth.md#email-verification-and-password-reset))
- [x] **Week 12 — Going live:** one Dockerfile (standalone output, migrations + admin at start, `PORT`), `/api/health` as the gate (database only; services reported), GitHub Actions CI, Render Blueprint ([deploy](docs/deploy.md))

**Open items (planned):** job posting rules and migration `006` ([ddd.md](ddd.md#job-posting-rules-planned)); validation middleware (400 `{ "error": "validation failed", "fields": … }`); consistent invalid-id answers (404 on users, 400 on jobs); `GET /api/users/{id}?include=jobs`; a factory and seed for applications; the `/jobs` and `/applications` pages in Swagger.

## 🚀 Run from zero

Prerequisites: [Docker](https://www.docker.com/) with Docker Compose; [Node.js](https://nodejs.org/) 20.9+ (for the npm scripts and `npm run dev`).

```bash
# 1. Get the code and install the packages
git clone https://github.com/AymanTalal/alumni.git
cd alumni
npm install

# 2. Settings: copy the example, then put your own values in .env (never commit it)
cp .env.example .env
#    JWT_SECRET=          ← output of: openssl rand -base64 32
#    SEED_USER_PASSWORD=  ← dev password for the sample users (8+ chars, a letter and a number)
#    ADMIN_EMAIL=         ← your email
#    ADMIN_PASSWORD=      ← your password (8+ chars, a letter and a number)
#    MAIL_*, APP_URL=     ← optional, only to send emails (without them mail says "not configured")

# 3. Start the database, run the migrations (automatic) and start the app on http://localhost:3000
docker compose up --build

# 4. In a second terminal: sample data (once), then make yourself admin
docker compose --profile seed run --rm seed
docker compose --profile seed run --rm seed-admin

# 5. Open http://localhost:3000/login, log in with ADMIN_EMAIL / ADMIN_PASSWORD, then open /admin
```

`docker compose up` starts `db` (PostgreSQL 17) → `migrate` (runs once, exits) → `app` (production mode, `npm start`, port 3000; API docs at `/api/swagger`). Migrations again by hand: `docker compose run --rm migrate`. Add `--build` whenever the code changed. Stop with `docker compose down` (data stays in the `pgdata` volume; **never `docker compose down -v`** — it deletes the database).

**Without Docker for the app** (Docker still runs the database), steps 3–4 become:

```bash
docker compose up -d db          # only the database
npm run migrate                  # create the tables (reads DATABASE_URL from .env)
npm run seed                     # sample data
npm run seed:admin               # make ADMIN_EMAIL an admin
npm run dev                      # http://localhost:3000
```

Only one app can use port 3000: `docker compose stop app` before `npm run dev`. `npm run build` needs no running database.

**The `logs/` folder** comes with the clone (only `logs/.gitkeep` is committed); server errors go to `logs/error.log`. Keep the folder — if missing, Docker creates it as `root` on Linux and the app (user `node`) may not be able to write it.

### Commands

| Command | What it does |
|---|---|
| `docker compose up --build` / `docker compose down` | Start everything / stop it (volume kept) |
| `docker compose up db migrate` | Only the database + migrations (for `npm run dev`) |
| `npm run dev` · `npm run build` · `npm start` · `npm run lint` | Develop · build · run built app · ESLint |
| `npm run migrate` · `npm run migrate:down` | Apply pending migrations · roll back the latest ([database](docs/database.md#-migrations)) |
| `npm run seed` · `npm run seed:fresh` | Sample data if empty · wipe users, announcements, postings (and applications), then seed |
| `docker compose --profile seed run --rm seed` · `… seed-admin` | The same from Docker |
| `npm run seed:admin` | Make `ADMIN_EMAIL` an admin ([auth](docs/auth.md#make-yourself-admin)) |
| `npm run mail:test -- you@example.com` | Send one test email, prints `sent` or the reason |
| `docker compose exec db psql -U alumni -d alumni` | SQL prompt |
| `docker compose logs -f app` · `tail -f logs/error.log` | Request lines and errors · the error log |

## 🌍 Going live

**Live:** `https://<your-service>.onrender.com` *(placeholder — put the real address here after the first deploy)*

"A machine tries it first, nobody carries it."
- **CI:** every push and pull request to `main` runs `.github/workflows/ci.yml`: lint, build, the Docker image, a fresh PostgreSQL, then `GET /api/health` must be 200.
- **CD:** Render (`render.yaml`, `autoDeployTrigger: checksPass`) deploys a commit on `main` by itself only when CI is green.
- **Red = the old version stays:** failed checks mean no deploy; a new version whose migrations or health check fail never gets traffic.

**Free plan limits:** the app **sleeps after 15 minutes** without visitors (the next visit waits ~1 minute); the **disk is empty after every deploy** (so photos live in Cloudinary and `logs/error.log` starts over); the free **database expires after 30 days**; outgoing mail only on **port 2525** (25, 465 and 587 are blocked). Step by step and the values to type in: [docs/deploy.md](docs/deploy.md).

## 🔧 Environment variables

Copy `.env.example` to `.env`; it has placeholders only. **Never commit `.env`.**

- `POSTGRES_*`, `DATABASE_URL` — database settings (defaults work locally; see [database](docs/database.md#database-service))
- `JWT_SECRET` — signs login tokens; long random value (`openssl rand -base64 32`)
- `SEED_USER_PASSWORD` — password of every sample user created by `npm run seed`
- `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (optional) — the admin made by `npm run seed:admin`
- `MAIL_HOST`, `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` — SMTP settings of the mail service (optional)
- `APP_URL` — the site's address, for links inside emails (optional)
- `PORT` — the app's port in the container (default 3000; Render sets its own). `DATABASE_SSL` — `true` / `verify` to force SSL to the database (optional; `?sslmode=require` in `DATABASE_URL` does the same; local Docker uses none)
- `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` — the Cloudflare Turnstile bot check (`.env.example` has Cloudflare's always-pass test keys; without them the check is skipped)
- `CLOUDINARY_URL` — profile photos (`cloudinary://<api key>:<api secret>@<cloud name>`, from the Cloudinary dashboard; optional: without it uploads are "not configured" and everyone shows initials)

## 📚 Docs

| File | What it holds |
|---|---|
| [docs/architecture.md](docs/architecture.md) | Layers, MVC mapping, folders, request flows, current limitations |
| [docs/api.md](docs/api.md) | JSON routes and pages, error shapes, Swagger |
| [docs/auth.md](docs/auth.md) | Roles, permissions, login, tokens, admin, menus, personal pages |
| [docs/middleware.md](docs/middleware.md) | Logger, error handler, 404 guard, error log, 404/500 pages, redirects, rules |
| [docs/services.md](docs/services.md) | Mail, bot check (Turnstile), profile photos (Cloudinary), planned services |
| [docs/database.md](docs/database.md) | Database service, migrations, seeding, the forgetting test |
| [docs/deploy.md](docs/deploy.md) | Going live: the container's start, CI (GitHub Actions), Render, the values to fill in |
| [docs/design.md](docs/design.md) | Theme tokens, shared UI pieces, accessibility |
| [ddd.md](ddd.md) | Data Design Documentation: tables, fields, rules, ER diagram, decisions |
| [BRAND.md](BRAND.md) | Brand kit: name, promise, colors, type, voice, logo |
| [DESIGN.md](DESIGN.md) | How pages are built; references in [docs/references/](docs/references/README.md) |
| [AGENTS.md](AGENTS.md) | Rules for AI coding assistants (which doc to read and update) |

## 👤 Author

**Ayman** — MIS Student · Istanbul University · 📍 Istanbul, Turkey

## 📄 License

Developed for academic purposes. License to be determined if/when adopted for production use.

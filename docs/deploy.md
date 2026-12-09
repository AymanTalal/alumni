# Deploy: going live on Render (Week 12)

"A machine tries it first, nobody carries it." **CI** = a machine tries every push. **CD** = green goes live by itself. **Red** = the old version stays.

```
git push ──► GitHub Actions (.github/workflows/ci.yml) ──green──► Render builds the Dockerfile ──► /api/health 200? ──yes──► live
                         └──red──► no deploy                                    └──no──► the old version stays live
```

## The container (one Dockerfile for `docker compose up` and Render)

- `next build` writes **standalone output** (`output: "standalone"` in `next.config.ts`): a small `server.js` with only the files it needs. The image copies it, `.next/static`, `public/`, `migrations/` and `scripts/` (339 MB).
- **Start** (`scripts/start.sh`, the image's `CMD`):
  1. `node scripts/migrate.mjs up`. A failing migration (or a database it can't reach) **stops the container** with the reason ("The migrations failed (reason above), so the app was not started."). A lock lets only one container migrate at a time.
  2. When **both** `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set: `scripts/seed-admin.mjs` (creates or promotes the admin, verified; safe on every start; never prints the password). Not set → skipped without a word. A failure (e.g. a weak password) is printed and the app still starts.
  3. The server on **`0.0.0.0:$PORT`** (default 3000; Render sets its own).
- **Database SSL:** `?sslmode=require` in `DATABASE_URL` or `DATABASE_SSL=true` ([database.md](database.md#database-service)). Render's internal URL and local Docker need none.
- **`NEXT_PUBLIC_TURNSTILE_SITE_KEY`** is built into the page: the Dockerfile declares it as a build `ARG`. Compose passes it as a build argument; Render passes every environment variable to `docker build` as a build argument. Changing it needs a new build.
- `docker compose up --build` works as before; the `migrate` service still runs first, so the app's own migration step finds "No pending migrations".
- `npm start` (`next start`) still works on your machine, with a warning that standalone output prefers `node .next/standalone/server.js`. Docker doesn't use it.

## The gate: `/api/health`

**200** when the app and the **database** work; the outside services are **reported** only (`mail`, `photos`: `ok` / `down` / `not configured`; `captcha`: `configured` / `not configured`). A mail outage or a machine without keys can't block a deploy. **503** when the database can't be reached. Details: [services.md](services.md#health-what-is-checked-week-12).

**Which version is live?** The site footer shows "Version abc1234 · built …" (the first 7 characters of Render's `RENDER_GIT_COMMIT`; "Version dev" on your machine), and `/api/health` has the same in `version` — compare it with `git log -1 --format=%h` to check that a push really went live.

## CI: `.github/workflows/ci.yml`

On every **push and pull request to `main`**, at most 10 minutes, no secrets:

1. `npm ci` → `npm run lint` → `npm run build` (Node 24, like the image).
2. `docker build` (the same Dockerfile as Render).
3. A PostgreSQL 17 service container (empty, throwaway password).
4. `docker run` the image with that `DATABASE_URL`, a random `JWT_SECRET` (masked in the log) and **no** mail / Cloudinary / Turnstile keys → it migrates the empty database and starts.
5. Waits up to 2 minutes for `GET /api/health` = **200**; otherwise the job fails and prints the container's logs.

See the runs in GitHub → **Actions**. A push to another branch runs nothing until its pull request to `main`.

## Render, step by step

1. **Push** the repository (with `render.yaml` and `.github/workflows/ci.yml`) to GitHub, on `main`. Check that the first CI run in **Actions** is green.
2. Sign in at [render.com](https://render.com) with GitHub. **New → Blueprint** → pick this repository → Render reads `render.yaml` and shows: a web service **`iu-alumni`** (Docker, free, Frankfurt) and a PostgreSQL database **`iu-alumni-db`** (free, Frankfurt, PostgreSQL 17).
3. Render asks for every value marked `sync: false` (below). Fill them in, then **Apply**. Render creates the database, builds the Dockerfile, starts the container (migrations → admin → app) and checks `/api/health` before sending traffic.
4. When it says **Live**, open the address it shows (`https://iu-alumni.onrender.com` if the name was free; otherwise with a suffix). Put that address in **`APP_URL`** (service → **Environment**; saving redeploys), and in README's "Going live".
5. Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`, open `/admin`, and check `/api/health`. Optional: once the admin exists you may delete `ADMIN_PASSWORD` on Render. Otherwise **every start sets the admin's password back to it**, also after you change it on `/me`.
6. **Turnstile:** with real keys, add the Render domain to the widget's hostnames in Cloudflare (Turnstile → your widget → Hostnames). Cloudflare's test keys work on any domain but always pass.
7. **From now on:** `git push` to `main` → CI → green → Render deploys by itself (`autoDeployTrigger: checksPass`). Red → nothing happens; the live site stays as it was.

### Values you type on Render

| Key | What to put | Needed? |
|---|---|---|
| `ADMIN_EMAIL` | Your admin login email | Yes, to get an admin (empty = no admin made) |
| `ADMIN_PASSWORD` | 8+ characters, a letter and a number; not the `.env.example` placeholder | Yes, with `ADMIN_EMAIL` |
| `APP_URL` | The live address, e.g. `https://iu-alumni.onrender.com` (no trailing `/`). Unknown before the first deploy: type the expected one, fix it after step 4 | For email links |
| `MAIL_HOST` | SMTP server (Mailtrap sandbox: `sandbox.smtp.mailtrap.io`; Brevo: `smtp-relay.brevo.com`) | For email (verify, reset) |
| `MAIL_USER` | SMTP login from the provider | For email |
| `MAIL_PASS` | SMTP password / key from the provider | For email |
| `MAIL_FROM` | e.g. `IU Alumni <no-reply@your-domain>` (Brevo: a verified sender) | For email |
| `CLOUDINARY_URL` | `cloudinary://<api key>:<api secret>@<cloud name>` (Cloudinary → Settings → API Keys; reveal the secret) | For photos |
| `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile secret (or the test one `1x0000000000000000000000000000000AA`) | For the bot check |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key (or the test one `1x00000000000000000000AA`) | For the bot check (built into the page) |

Already in `render.yaml` (don't type them): `DATABASE_URL` (from the database, internal address), `JWT_SECRET` (generated by Render), `NODE_ENV=production`, `MAIL_PORT=2525`. Render sets `PORT` itself. A value left empty means that feature says "not configured"; the rest of the site works.

## Free plan limits (Render's, can change)

- **Sleeps after 15 minutes** without requests; the next visit wakes it (about a minute). 750 free instance hours a month.
- **The disk is empty after every deploy and restart:** nothing is kept in the container. Photos are in Cloudinary and data in PostgreSQL; `logs/error.log` starts over (use Render's **Logs** tab).
- **The free database expires 30 days** after it is created (Render then gives a short grace period to upgrade, then deletes it). 1 GB. Export first if the data matters: `pg_dump` with the external URL.
- **Mail:** outgoing SMTP ports 25, 465 and 587 are blocked → `MAIL_PORT=2525` (Mailtrap and Brevo both accept it).
- The database has `ipAllowList: []`: only Render services can connect. To use psql from your machine, add your IP under the database's **Access Control**, then use the **External** URL with `?sslmode=require`.

## Check it locally (what CI does)

```bash
npm ci && npm run lint && npm run build
docker build -t alumni:ci .
docker run --rm -p 3000:3000 -e DATABASE_URL="postgresql://…" -e JWT_SECRET="$(openssl rand -base64 32)" alumni:ci
curl -i http://localhost:3000/api/health      # 200 { "status": "ok", "database": "ok", …, "version": { "commit": "dev", … } }
```

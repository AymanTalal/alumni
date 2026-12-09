# API and routes

Swagger UI: `/api/swagger` (groups: API Users, API Register, API Auth, API Announcements, API Job Postings, API Applications; **Authorize** takes the token; **Try it out** sends real requests). The OpenAPI spec is hand-written in `lib/openapi.ts` (rendered with `swagger-ui-dist`).

**Rule:** any API or page route change → update `lib/openapi.ts` and the tables below in the same commit. Every handler is wrapped in `withApiMiddleware` / `withExistingResource` ([middleware.md](middleware.md)). Who may call what: [auth.md](auth.md). 🔒 = needs `Authorization: Bearer <token>`.

## JSON API

Controller by prefix: `/api/users` → `ApiUserController`; `/api/register` → `ApiRegisterController`; `/api/login`, `/api/me` (GET) → `ApiAuthController`; `/api/me/*` (and `PATCH /api/me`) → `ApiMeController`, except `/api/me/photo` and `/api/users/{id}/photo` → `ApiPhotoController`; `/api/announcements` → `ApiAnnouncementController`; `/api/jobs`, `/api/users/{id}/jobs` → `ApiJobPostingController`; `/api/applications`, `…/applications` → `ApiApplicationController`; `/api/health` → `ApiHealthController`. Bodies are JSON or form-data unless noted.

| Method | Route | Description |
|---|---|---|
| `GET` | `/api/health` | The deploy gate: **200** `{ "status": "ok", "database": "ok", "mail", "photos", "captcha" }` when the app and its database work (each service only **reported**: `ok` / `down` / `not configured`; `captcha`: `configured` / `not configured`); **503** `service unavailable` when the database can't be reached ([services.md](services.md#health-what-is-checked-week-12)) |
| `GET` / `POST` | `/api/users` | 🔒 List users / create a user (form-data). Create: admin only |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/users/{id}` | 🔒 One user / replace (form-data) / update some fields (form-data) / delete |
| `POST` | `/api/register` | Public sign-up (+ `captchaToken` when captcha is configured, else 400 `captcha failed`): `name`, `email`, `password`, `confirmPassword` required; `graduationYear`, `department`, `city` optional. **201** + the user + `emailSent` (never the hash; a `role` in the body is ignored, always graduate), **400** `{ "error": "validation failed", "fields": { … } }`, **409** `"An account with this email already exists."` |
| `POST` | `/api/login` | Public. `{ email, password, captchaToken }` (400 `captcha failed` when configured and missing / refused) → **200** `{ "token": "…" }` (JWT, 1 day), **401** `{ "error": "invalid email or password" }` for every failed login, **400** for a missing field or non-JSON body, **403** `{ "error": "email not verified" }` (only after the right password) |
| `POST` | `/api/verify-email/resend` | Public. `{ email }` → **200** `{ message }` (same for unknown / verified emails), 400, **429** (3 per email per 15 min), **503** `email not sent` |
| `POST` | `/api/forgot-password` | Public. `{ email, captchaToken }` (400 `captcha failed`) → **200** always "If an account exists for this email, we sent a link.", 400, 429 |
| `POST` | `/api/reset-password` | Public. `{ token, password, confirmPassword }` → **200**, 400 `validation failed`, 400 `{ "error": "invalid token", "reason": … }` |
| `GET` | `/api/me` | 🔒 `{ id, name, role }` (role from the database); **401** `{ "error": "login required" }` otherwise |
| `PATCH` | `/api/me` | 🔒 Change your profile: `name`, `department`, `city`, `graduationYear` (only fields sent; `email`, `role`, `id` ignored) — 200 / 400 `validation failed` |
| `PUT` | `/api/me/password` | 🔒 `currentPassword`, `newPassword`, `confirmPassword` — **204** / 400 |
| `POST` / `DELETE` | `/api/me/photo` | 🔒 Your profile photo. POST: **multipart/form-data**, field `photo` (JPEG, PNG or WebP by its bytes, ≤ 2 MB) → **200** `{ "photoUrl": "https://res.cloudinary.com/…" }` (the old photo is removed from Cloudinary); **400** `validation failed` `{ "photo": "Please choose a JPEG, PNG or WebP image up to 2 MB." }`; **503** `service unavailable` ("Photo uploads are not configured." / "The photo could not be uploaded. Try again later."). DELETE → **200** `{ "photoUrl": null }`. Never the public id |
| `GET` | `/api/me/applications` | 🔒 Your applications, each with its job posting |
| `GET` | `/api/me/jobs` | 🔒 Postings you own, each with `applicationCount` and `applicants` |
| `GET` / `POST` | `/api/announcements` | List (newest first) / create (`title`, `content` required; `author` optional; admin only) |
| `GET` / `PUT` / `PATCH` / `DELETE` | `/api/announcements/{id}` | One / replace / update some fields / delete |
| `GET` | `/api/jobs` | List postings, newest first |
| `POST` | `/api/jobs` | 🔒 Create a posting: `title` required, `company` optional → 201; the owner (`createdBy`) is the logged-in user |
| `POST` | `/api/users/{id}/jobs` | 🔒 Create a posting owned by user `{id}` — yourself, or an admin for anyone (403 otherwise) |
| `POST` / `DELETE` | `/api/users/{id}/photo` | 🔒 The same as `/api/me/photo` for user `{id}` — yourself, or an admin for anyone (**403** `not allowed` otherwise; 404 no such user) |
| `GET` / `PATCH` / `DELETE` | `/api/jobs/{id}` | One posting (404 "No job posting with id …") / update `title` and/or `company` (owner or admin) / delete (**204**) |
| `POST` | `/api/jobs/{id}/applications` | 🔒 Apply — graduates only, for themselves; no body needed (a `userId` or `status` in the body is ignored): 201 `pending`; 403 for an admin or for your own posting; 404 posting; **409** "User already applied to this job posting" |
| `GET` | `/api/jobs/{id}/applications` | 🔒 A posting's applications, newest first (`[]` if none; 404) — owner or admin |
| `GET` | `/api/users/{id}/applications` | 🔒 A user's applications, newest first (`[]` if none; 404 "No user with id …") |
| `GET` | `/api/applications` | 🔒 Applications, newest first (a graduate gets only their own, an admin all) |
| `GET` / `PATCH` / `DELETE` | `/api/applications/{id}` | One (404 "No application with id …") / change **only** `status` (`pending`, `accepted`, `rejected`; other fields ignored) / delete (**204**) |

Deleting a user or a posting deletes its applications (`ON DELETE CASCADE`); deleting a user keeps their postings (owner becomes empty).

## Pages (HTML)

`POST` rows are Server Actions (browser form submissions), not REST endpoints; from Postman or scripts use the API above. Swagger documents the users, register/login and announcements pages; the jobs and applications pages are not in Swagger yet.

| Route | What |
|---|---|
| `GET /` | Homepage: promise, counts, newest postings and announcements |
| `GET /about` | What IU Alumni is |
| `GET /users` · `/users/new` · `/users/{id}` · `/users/{id}/edit` | Person cards (login required) · "Add a graduate" form (admin) · one user (+ the postings they applied to, read-only) or the 404 page · edit form. Server Actions: create (→ `/users/{id}`), update, delete (→ `/users`) |
| `GET /announcements` · `/new` · `/{id}` · `/{id}/edit` | Cards, newest first · "Post an announcement" · one · edit. Actions: create, update, delete |
| `GET /jobs` · `/jobs/new` · `/jobs/{id}` · `/jobs/{id}/edit` | Job cards with application counts · "Post a job" · one posting + Applications section (apply / status / remove) · edit + Delete. Actions in `app/jobs/actions.ts` |
| `GET /applications` | Every application (applicant, posting, status, date) |
| `GET /register`, `/register/done` · `POST /register` | Public sign-up form · "Your account is ready." · action redirects to `/register/done` |
| `GET /login` (`?next=/path`) · `POST /login` | Public login form · action sets the cookie, redirects to the safe `next` or `/`; unverified email → "Please verify your email first." + Send the link again |
| `GET /verify-email?token=…` | Verifies the email (one use) or says why the link doesn't work + Send a new link |
| `GET /forgot-password` · `POST` | Email field · always the same answer |
| `GET /reset-password?token=…` · `POST` | New password form · on success → `/login` with a one-time message |
| `POST` (any page) | Header **Log out** button (`logoutAction`): deletes the cookie, redirects to `/` with the one-time "You are logged out." |
| `GET /me`, `/me/edit`, `/me/applications`, `/me/jobs` | Personal area (logged in; always your data). Actions: change password, update profile, upload / remove profile photo (`/me/edit`), withdraw, accept/reject applicants, delete my posting |
| `GET /admin`, `/admin/users` (`?q=`), `/admin/jobs`, `/admin/applications`, `/admin/announcements`, `/admin/mail` | Admin panel (admins only; guest → `/login?next=…`, graduate → 403 page). Actions: change role, remove a user's photo, delete user, set owner, delete posting / application / announcement, change status, send a test email (`/admin/mail`: 5 per admin per 10 minutes) |
| `GET /hello`, `/hello/{name}`, `/sum/{a}/{b}` | Week 2 plain-text routes |

## Error shapes

Built once in `lib/http/`; never hand-build them. Full table: [../ddd.md](../ddd.md#error-shapes-of-the-json-api).

| Status | Body | From |
|---|---|---|
| 400 | `{ "error": "captcha failed" }` (bot check, `lib/http/captchaFailed.ts`) · `{ "error": "<message>" }` (first problem) or `{ "error": "validation failed", "fields": { … } }` (register, login, `/api/me`) | controllers / Models; rejected data (`23505`, `23503`, `23514`, `23502`, `22P02`, `22003`) is mapped to a clear 400 by the error handler |
| 401 | `{ "error": "login required" }` / `{ "error": "invalid email or password" }` | auth middleware / login |
| 403 | `{ "error": "not allowed" }` / `{ "error": "email not verified" }` | auth middleware / controller ownership checks / login of an unverified email |
| 404 | `{ "error": "not found", "reason": "…" }` via `notFound(reason)` | 404 guard, controllers, catch-all |
| 405 | no body | Next.js (wrong method on an existing path) |
| 409 | `{ "error": "<message>" }` | duplicate (email, application) |
| 429 | `{ "error": "too many requests", "reason": "Try again in N minutes." }` + `Retry-After` | email-link limits (`lib/http/tooManyRequests.ts`) |
| 500 | `{ "error": "internal error" }` | error handler |
| 503 | `{ "error": "service unavailable", "reason": "The database is not reachable. Try again later." }` (photo routes: their own reason, see above) | error handler · `ApiPhotoController` |

404 `reason` examples: `No user with id 99999`, `No job posting with id 99999`, `No application with id 99999`, `No announcement with id 99999`, `No route matches GET /api/doesnotexist` (catch-all `app/api/[...path]/route.ts`, every method). A missing id in the **body** (`POST /api/jobs/3/applications` with `{"userId": 99999}`) is a 404 from the controller with the same shape.

What the API answers to invalid requests:

| Request | Answer |
|---|---|
| `GET /api/jobs/abc`, `/api/jobs/0` (same for applications; announcements: `abc`) | **400** `{ "error": "Job posting id \"abc\" is not a valid number" }` |
| `GET /api/users/abc`, `/api/users/0`, `/api/announcements/0` | **404** `{ "error": "not found", "reason": "No user with id abc" }` (old status kept) |
| `POST /api/jobs` with broken JSON | **400** `{ "error": "Request body must be JSON (application/json) or form-data" }` |
| `POST /api/jobs` with `{"title": "  "}` | **400** `{ "error": "\"title\" can't be empty" }` |
| `POST /api/users` without `name` | **400** `{ "error": "\"name\" is required and must be a non-empty string" }` |
| Any request while the database is stopped | **503** (also written to `logs/error.log`) |

Open: invalid ids answer 404 on `/api/users/{id}` but 400 on `/api/jobs/{id}` (to be made consistent in the validation task, ddd.md question 10); 400 messages name only the first problem until the validation middleware lists every field ("planned").

# Architecture

Layers, MVC mapping, folders. Related: [api.md](api.md) (routes), [middleware.md](middleware.md), [services.md](services.md), [auth.md](auth.md), [../ddd.md](../ddd.md) (data).

## Layers

Every request goes through six layers, each with one job. Rules: a route holds no SQL, a model has no HTTP/Next.js code, a view never calls a controller.

| Layer | Question | Folder | Example |
|---|---|---|---|
| route | Which door? | `app/` (`route.ts` API, `page.tsx` pages) | `app/api/users/route.ts`: `POST /api/users` → `ApiUserController.create` |
| middleware | May it come in? | `lib/middleware/` (logger, error handler, auth, 404 guard) | `withApiMiddleware(…, only("admin"))`: guest 401, graduate 403 before any controller |
| controller | What was asked, what do we answer? | `lib/controllers/` | `ApiRegisterController.register` → 201 / 400 / 409 |
| model | What is in the table? | `lib/models/` | `registerUser` in `lib/models/user.ts`: rules, bcrypt hash, `INSERT` |
| view | What does the person see? | `lib/views/` (markup only) | `lib/views/users/PersonCard.tsx` (for the JSON API the returned JSON is the view) |
| service | How do we talk to other companies' software? | `lib/services/` | `sendMail(…)` in `lib/services/mailService.ts` ([services.md](services.md)) |

```mermaid
flowchart LR
    Browser(["Browser or Postman"]) --> Route["route<br/>app/"]
    Route --> Middleware["middleware<br/>lib/middleware"]
    Middleware --> Controller["controller<br/>lib/controllers"]
    Controller --> Model["model<br/>lib/models"]
    Model --> DB[("PostgreSQL<br/>our own container")]
    Controller --> Service["service<br/>lib/services"]
    Service ==>|"the internet"| Outside{{"Other companies' software<br/>e.g. a mail server"}}
    Controller --> View["view<br/>lib/views"]
    View --> Browser
```

- Only the **service** layer talks to other companies' software over the internet. The model talks to our own PostgreSQL through `lib/db.ts`.
- A service reads its own keys from `.env`; nothing else does. Our own settings are different: `DATABASE_URL` → `lib/db.ts`, `JWT_SECRET` → `lib/auth/token.ts`.
- API routes go through the whole middleware line ([middleware.md](middleware.md)). Pages get `proxy.ts` (log line, redirects) and `requireLogin` / `allowOnly` / `requireAdmin` ([auth.md](auth.md)).

## MVC in Next.js

Next.js organises code by URL (folders under `app/`), not by role; the MVC roles live in its file conventions:

```
Route / Page / Server Action → Controller → Model → lib/db.ts → PostgreSQL
                                   └→ View component renders the result (pages only)
```

| Role | Where | Notes |
|---|---|---|
| Model | `lib/models/{user,announcement,jobPosting,application}.ts` | Async CRUD in plain parameterized SQL (`$1, $2`, `INSERT/UPDATE/DELETE … RETURNING`) through `query()` in `lib/db.ts`. No HTTP/Next.js code. Maps `snake_case` columns to `camelCase` fields. Rules live here: `validateJobPosting`, `validateApplication`, `validateStatus`, `registerUser`. Application also has read-only joins for pages (`getApplicationsWithUsersByJobPostingId`, `getApplicationsWithJobPostingsByUserId`, `getAllApplicationsWithDetails`) |
| Controller | `lib/controllers/` | Two per resource: `Api…Controller` (Request in, `NextResponse.json` out, status codes) and a page controller (plain arguments in, `{ thing }` / `{ error }` out, no HTTP). Both use the same Model, so API and pages always show the same data. API controllers have no try/catch (errors go to the error handler); page controllers turn database errors into a friendly `{ error }` using the page wording in `pageMessages.ts`; `databaseErrors.ts` turns rejected data into 400 messages |
| View | `lib/views/*`, shared pieces in `lib/views/ui/`, tokens in `app/globals.css` | Markup and Tailwind only; data and Server Actions come in as props |

- `route.ts` files, `page.tsx` files and `actions.ts` are thin: they call the matching controller function and pass the result on. `/hello`, `/sum` and `/api/health` are small routes without a Model.
- **Server Actions for page forms:** a `page.tsx` and a `route.ts` can't share a URL, so form `action`s are Server Actions (`"use server"` in `app/<section>/actions.ts`); the browser POSTs to the page it is on. Edit forms and Delete buttons attach the id with `action.bind(null, id)`. They can't be called from Postman/Swagger — use the `/api/…` routes.

### Page → controller → model map

| Pages | Controller (page side) | Model | Server Actions |
|---|---|---|---|
| `/` | `HomeController.getOverview` (read-only counts + newest) | all four | — |
| `/users`, `/users/new`, `/users/{id}`, `/users/{id}/edit` | `UserController` | `user.ts` (+ `application.ts` for the user's applications) | `app/users/actions.ts` |
| `/announcements…` | `AnnouncementController` | `announcement.ts` | `app/announcements/actions.ts` |
| `/jobs`, `/jobs/new`, `/jobs/{id}`, `/jobs/{id}/edit` | `JobPostingController`, `ApplicationController` (they only call the Models and turn results into `{ error }`) | `jobPosting.ts`, `application.ts`, `user.ts` | `app/jobs/actions.ts` (posting CRUD, apply / status / remove) |
| `/applications` | `ApplicationController` | `application.ts` | same actions as `/jobs/{id}` |
| `/register`, `/register/done` | `RegisterController` | `user.ts` | `app/register/actions.ts` |
| `/login` | `AuthController` | `user.ts` | `app/login/actions.ts` (`loginAction`, `logoutAction`) |
| `/me…` | `MeController` | all | `app/me/actions.ts` |
| `/admin…` | `AdminController` (+ page controllers) | all | `app/admin/actions.ts` |

API routes and their controllers: [api.md](api.md).

## Folders

```
alumni/
├── app/                      Next.js App Router (each folder = a URL segment)
│   ├── layout.tsx            root layout: SiteHeader + SiteFooter
│   ├── not-found.tsx · forbidden.tsx · error.tsx · global-error.tsx   404 / 403 / 500 pages
│   ├── globals.css           Tailwind + design tokens (@theme)
│   ├── page.tsx · about/     homepage, /about
│   ├── register/ login/      sign-up, login (page.tsx + actions.ts; register/done)
│   ├── me/ admin/            personal area, admin panel (page.tsx per tab + actions.ts)
│   ├── users/ announcements/ jobs/   list, new/, [id]/ (page, not-found.tsx, edit/), actions.ts
│   ├── applications/page.tsx every application
│   ├── hello/ sum/           Week 2 routes
│   └── api/                  every JSON route (route.ts), [...path]/ catch-all 404, swagger/ (page.tsx + SwaggerView.tsx)
├── lib/
│   ├── db.ts                 PostgreSQL pool + query(text, params)
│   ├── navigation.ts         the menu: every item once, who sees it (via permissions.ts)
│   ├── openapi.ts            OpenAPI spec rendered at /api/swagger (hand-written)
│   ├── middleware/           index.ts (withApiMiddleware, withExistingResource), chain.ts, logger.ts, errorHandler.ts, auth.ts, notFoundGuard.ts
│   ├── routing/pageRedirect.ts   308 rules used by proxy.ts
│   ├── log/errorFile.ts      appendErrorEntry(): writes logs/error.log
│   ├── services/             mailService.ts, captchaService.ts, imageService.ts (services.md)
│   ├── http/                 notFound.ts, serverError.ts, validationFailed.ts, unauthorized.ts, forbidden.ts: the shared JSON error shapes
│   ├── auth/                 token.ts (JWT), session.ts (cookie, getCurrentUser), permissions.ts (who may do what), requestUser.ts
│   ├── controllers/          Api*Controller + page controllers, databaseErrors.ts, pageMessages.ts
│   ├── models/               user.ts, announcement.ts, jobPosting.ts, application.ts, emailToken.ts, health.ts
│   └── views/                me/ admin/ auth/ register/ home/ users/ announcements/ jobs/ applications/ ui/
├── migrations/               NNN_name.up.sql / .down.sql (see database.md)
├── scripts/                  migrate.mjs, seed.mjs, seed-admin.mjs, mail-test.mjs, start.sh (the container's start: deploy.md), factories/, lib/database.mjs
├── public/logo.png           İstanbul Üniversitesi logo
├── logs/                     error.log (git-ignored; only .gitkeep committed; mounted into the app container)
├── docs/                     these docs; design/ (before/after images); references/ (3 design references + index)
├── proxy.ts                  page requests: 308 redirects + one log line
├── Dockerfile · docker-compose.yml · .dockerignore · .env.example · .gitignore
├── render.yaml · .github/workflows/ci.yml   Render Blueprint and the CI gate (deploy.md)
├── next.config.ts · tsconfig.json (`@/` alias) · eslint.config.mjs · postcss.config.mjs
└── README.md · AGENTS.md · CLAUDE.md · ddd.md · BRAND.md · DESIGN.md
```

`lib/views/ui/` (markup only, used by every view): `Button`, `Card`, `Badge`/`StatusBadge`, `PageContainer`, `Table`, `Field` (+ `Input`, `Textarea`, `Select`, `FormMessage`), `EmptyState`, `NotFoundView`, `ForbiddenView`, `SectionNotFound`, `ServerErrorView`, `RequestedPath`, `TextLink`, `Hero`, `LinkCard`, `Avatar`, `IconCircle`, `Chip`, `icons`, `Panel`, `PageBand`, `Inset`, `DetailHeader`, `DateBlock`, `BarList`, `StatsStrip`, `SiteHeader`, `SiteFooter`, `NavLinks`. Usage: [design.md](design.md), [../DESIGN.md](../DESIGN.md).

Other view files: `users/` (`UserListView`, `PersonCard`, `UserDetailView`, `UserCreateForm`, `UserEditForm`, `DeleteUserButton`), `announcements/` (`AnnouncementListView`, `AnnouncementCard`, `AnnouncementDetailView`, `AnnouncementCreateForm`, `AnnouncementEditForm`, `DeleteAnnouncementButton`, `formatDate.ts`), `jobs/` (`JobPostingListView`, `JobCard`, `JobPostingDetailView`, `JobPostingCreateForm`, `JobPostingEditForm`, `DeleteJobPostingButton`), `applications/` (`JobApplicationsView`, `JobApplyPanel`, `ApplicationCreateForm`, `ApplicationListView`, `ApplicationStatusForm`, `DeleteApplicationButton`, `UserApplicationsView`), `home/HomeView`, `auth/LoginForm`, `register/RegisterForm`, `me/` (`MeShell`, `ProfileView`, `ProfileEditForm`, `PasswordForm`, `MyApplicationsView`, `MyJobPostingsView`), `admin/` (`AdminShell`, `AdminNav`, the tables, `RoleForm`, `OwnerForm`).

## Request flow examples

**`POST /api/users`:** route (`withApiMiddleware`: logger, error handler, auth) → `ApiUserController.create` reads the body (JSON or form-data), checks `name` → Model `createUser` runs `INSERT … RETURNING` → controller answers `NextResponse.json(user, { status: 201 })` → logger prints `10:20:30 POST /api/users 201 18ms`. The new user is at once visible at `GET /api/users/{id}`, `/users` and in `psql`, and survives restarts.

**`POST /api/jobs`** (with `{"title":…,"userId":999}`): the controller passes the body to `createJobPosting(body, ownerId)`; `validateJobPosting` applies the rules; the `userId` in the body is ignored — the owner is the logged-in user (the auth middleware answers 401 first).

**User form on `/users/new`:** `UserCreateForm` → Server Action `createUserAction` (`app/users/actions.ts`) → `UserController.create` (invalid → `{ error }` shown in the form, typed values kept) → `createUser` → `revalidatePath("/users")` and redirect to `/users/{id}`.

## Current limitations

- Invalid ids answer differently by resource (see [api.md](api.md#error-shapes)); to be made consistent in the validation task (ddd.md question 10).
- No validation middleware yet: each controller/Model answers `{ "error": "<message>" }` with the first problem found.
- Page forms are Server Actions, not a public API.
- The user edit form covers name, email and age only; other `extra` fields (e.g. `department`) change only through the API, and a cleared field is saved as an empty string.
- API success bodies and the 400 / 409 messages are still built inside the API controllers (the shared error bodies are in `lib/http/`).
- User validation (`name` required, `age` a whole number) lives in the controller layer (`UserController`, reused by `ApiUserController`); the database enforces its own constraints too (reported as 400).
- Users' `created_at` / `updated_at` exist in the table but are not shown (users keep their old shape).
- `lib/openapi.ts` is hand-written: update it with every route change.

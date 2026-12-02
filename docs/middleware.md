# Middleware (JSON API) and page routing

Every API request goes through: **logger → error handler → auth → 404 guard → (validation, planned) → controller → model**. Written once in `lib/middleware/`; auth is described in [auth.md](auth.md).

```
request → withLogger → withErrorHandler → withAuth / requireRole → withExists(resource) → route handler → controller → model
```

1. **`withLogger`** — outermost: times the request, logs the final status (also 401 / 403 / 404 / 503 / 500).
2. **`withErrorHandler`** — catches every error from everything after it.
3. **`withAuth` / `requireRole`** — 401 / 403; before the 404 guard so a guest gets 401, not 404.
4. **`withExists(resource)`** — 404 guard, only on routes with an `[id]`.
5. Route handler → controller → model ("own"/"self" checks are in controllers).

## Rules

- Every handler exported from `app/api/**/route.ts` is wrapped: `withApiMiddleware(handler, access)` (no id) or `withExistingResource("<resource>", access)(handler)` (with `[id]`), both from `lib/middleware/index.ts`. Never export a bare handler.
- A new middleware goes into the lines in `lib/middleware/index.ts` with `chain`, not into route files; keep logger first, error handler second. Today: `withApiMiddleware = chain(withLogger, withErrorHandler, auth)`, `withExistingResource(resource) = chain(withLogger, withErrorHandler, auth, withExists(resource))`. Validation will be added there.
- Every JSON 404 uses `notFound(reason)` (`lib/http/notFound.ts`); every 5xx uses `internalError()` / `serviceUnavailable()` (`lib/http/serverError.ts`). Don't build these bodies by hand.
- Controllers and Models don't catch unexpected errors (no `try/catch` around database calls, no log-and-rethrow): they go to `withErrorHandler`. Expected outcomes (validation, invalid id, not found, already applied) are returned as results.
- Never put an error message, stack, SQL, table/constraint name or file path in a response body. Never log request bodies, headers, cookies or query values.
- Why a wrapper and not `proxy.ts` for API routes: the Next.js Proxy runs before the route and never sees the response, so it can't know the final status or duration.
- Pages are handled by `proxy.ts`; it must never match `/api`, `/_next` or files in `public/`.
- `logs/` is never committed (only `logs/.gitkeep`; `logs` stays in `.dockerignore`).
- Planned, not implemented: job posting rules ([../ddd.md](../ddd.md#job-posting-rules-planned)) and the validation middleware (400 `{ "error": "validation failed", "fields": { … } }`). Keep them marked "planned".

## Logger

One line per API request: `HH:MM:SS METHOD PATH STATUS DURATIONms`, e.g. `10:20:30 POST /api/users 201 18ms`. Istanbul time (`Europe/Istanbul`), path without the query, the real final status, whole milliseconds. It doesn't change the response, and a failure to write the line doesn't fail the request. See it: `docker compose logs -f app` (or the `npm run dev` terminal).

**Page logging** (`proxy.ts`, same format via `writeLogLine`): one line per page view and form submission, with STATUS and DURATION as `-` (a Proxy can't see the page's response): `10:20:30 GET /jobs/1 - -`; a redirect it makes itself shows `308`. Not logged: `/api/*`, `/_next/static`, `/_next/image`, `favicon.ico`, files from `public/`, link prefetches (`next-router-prefetch` / `purpose: prefetch`), and the internal re-render after a Server Action redirect (header `x-action-redirect`, Next.js-internal; if a future version drops it, a redirecting form logs one extra line). `next dev` also prints its own request lines **with** the query string; `next.config.ts` (`logging.incomingRequests.ignore`) skips `/verify-email` and `/reset-password`, whose links carry a secret token (production doesn't log requests).

## Error handler (5xx)

| What went wrong | Answer |
|---|---|
| Database not reachable (`getaddrinfo ENOTFOUND db`, refused / reset / timeout, PostgreSQL starting or stopping `57P01`–`57P03`, class `08`) | **503** `{ "error": "service unavailable", "reason": "The database is not reachable. Try again later." }` |
| Anything else unexpected | **500** `{ "error": "internal error" }` |
| Database rejected the sent data (`23505`, `23503`, `23514`, `23502`, `22P02`, `22003`) | **400** `{ "error": "<clear message>" }` (client mistake; messages from `lib/controllers/databaseErrors.ts`) |

- The full error with stack is logged **once** with method and path, e.g. `GET /api/users → 503, unexpected error: Error: getaddrinfo ENOTFOUND db` (find it with `docker compose logs app | grep "unexpected error"`).
- Every 500 / 503 is also appended to **`logs/error.log`** (`lib/log/errorFile.ts`): Istanbul time, request (method + path), status, error, stack. Only server errors. In Docker `./logs:/app/logs` is mounted (the `node` user owns `/app/logs` in the image); `cat logs/error.log` or `tail -f logs/error.log`. The file is only appended to (delete it to start over); if it can't be written the request still gets its 500 / 503 and the terminal says so.
- A body that isn't valid JSON/form-data is a 400 from the controllers, not a 5xx.
- Pages and Server Actions don't use it: they keep friendly messages and log errors on the server.

## 404 guard

`withExists(resource)` (`lib/middleware/notFoundGuard.ts`) reads the id, asks the Model whether the row exists (no SQL in the middleware): missing → **404** and stop; exists → next step; id not a whole number above 0 (`abc`, `0`) → steps aside and the controller answers as before; lookup fails → error handler (503 / 500).

| Route | Guard |
|---|---|
| `/api/users/[id]`, `/api/users/[id]/applications`, `/api/users/[id]/jobs` | `withExists("user")` |
| `/api/jobs/[id]`, `/api/jobs/[id]/applications` | `withExists("jobPosting")` |
| `/api/applications/[id]` | `withExists("application")` |
| `/api/announcements/[id]` | `withExists("announcement")` |

Controllers still send 404 for a missing id in the **body** and for a row deleted between guard and controller (same `notFound(reason)`). Unknown API paths → catch-all `app/api/[...path]/route.ts`: `No route matches METHOD /path`. A wrong method on an existing path → 405 from Next.js. 404 reasons and invalid-request answers: [api.md](api.md#error-shapes).

## 404 page, 500 page and redirects (pages only; the API is never redirected)

- **404 page:** one look (`lib/views/ui/NotFoundView.tsx`): green band, empty state with the asked-for path (`usePathname`), links to the main pages, **Go to the home page**; status always 404.

| URL | Title | Reason |
|---|---|---|
| `/hello123`, `/applications/x` | We couldn't find that page. | The address may be mistyped, or the page may have moved. (`app/not-found.tsx`) |
| `/jobs/abc`, `/jobs/1.5`, `/users/0`, `/jobs/abc/edit` (invalid id) | We couldn't find that page. | "abc" isn't a job posting number, so this link can't be right. (users: "profile number") |
| `/jobs/99999` | We couldn't find that job posting. | It may have been deleted, or the link may be wrong. |
| `/users/99999`, `/announcements/99999` | We couldn't find that graduate or student. / …announcement. | same |

  Section pages (`app/jobs/[id]/not-found.tsx`, `users/[id]`, `announcements/[id]`) pass their text to `SectionNotFound`, which shows the invalid-id text when the id isn't a whole number above 0.
- **500 page:** `app/error.tsx` (inside the layout) or `app/global-error.tsx` (root layout failed), via `ServerErrorView`: what happened, **Try again**, **Go to the home page**, the error's reference for the server log; message and stack never shown. HTTP 500.
- **308 redirects** (`proxy.ts` using `lib/routing/pageRedirect.ts`, query string kept): singular → plural (`/job/3` → `/jobs/3`, `/user/5/edit` → `/users/5/edit`; also `/application`, `/announcement`); uppercase known sections lowercased (`/Jobs` → `/jobs`, `/Job/3?tab=a` → `/jobs/3?tab=a`, both rules in one step); `/jobs/` → `/jobs` (Next.js itself, before the proxy). Never redirected: `/api/*`, `/_next/*`, `public/` files, unknown paths. No loop (the target is already lowercase, plural, no trailing slash). Done in the proxy rather than `next.config` redirects because the target must be computed. Prefetches don't pass the proxy.
- **Unknown URLs show a real 404, never a redirect home** (a redirect hides typos and creates "soft 404s"); redirects only where the right address is certain.

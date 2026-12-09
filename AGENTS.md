# Read only what you need

Read only the docs you need for the task: `README.md` for the overview, then the one `docs/` file for the area you change. Do not read every doc.

| You change… | Read, and update in the same commit |
|---|---|
| An API route (`app/api/`) or a page route | `docs/api.md` + `lib/openapi.ts` |
| Layers, folders, controllers, views | `docs/architecture.md` |
| Roles, permissions, login, tokens, menus, `/me`, `/admin` | `docs/auth.md` (+ `ddd.md`) |
| Middleware, error shapes, logs, 404 / 500 pages, redirects (`proxy.ts`) | `docs/middleware.md` |
| A service (`lib/services/`, mail) | `docs/services.md` |
| A migration, model, table, column, factory, seed, validation rule | `ddd.md` + `docs/database.md` (a new migration also gets a row in its Migrations table) |
| Colors, tokens, shared UI | `BRAND.md` / `DESIGN.md` / `docs/design.md` |
| A command or env variable | `README.md` (Run from zero, Commands, Environment variables) |
| `Dockerfile`, `scripts/start.sh`, `.github/workflows/`, `render.yaml`, `/api/health` | `docs/deploy.md` (+ `README.md` "Going live") |

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Rules

- Every handler exported from `app/api/**/route.ts` is wrapped in `withApiMiddleware(...)` or `withExistingResource("<resource>")(...)` from `lib/middleware/index.ts`; never export a bare handler. Add a new middleware in that file with `chain` (logger first, error handler second), not in route files.
- JSON errors use the helpers in `lib/http/` (`notFound`, `internalError`, `serviceUnavailable`); never hand-build them, and never put an error message, stack, SQL, table or file path in a response body or log request bodies, headers, cookies or query values.
- Controllers and Models don't catch unexpected errors; `withErrorHandler` does.
- `proxy.ts` must never match `/api`, `/_next` or files in `public/`; unknown page URLs show the 404 page, never a redirect home. `logs/` is never committed (only `logs/.gitkeep`).
- "Planned" items (job posting rules, validation middleware) stay marked "planned" in the docs until built.
- The full middleware rules are in `docs/middleware.md#rules`; error shapes in `docs/api.md#error-shapes` and `ddd.md`.

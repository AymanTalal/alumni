# Auth

Everyone can read job postings and announcements. People, applying, posting and the rest need an account. **Who may do what** is decided in [../ddd.md](../ddd.md#-users-roles-and-permissions) and written once in `lib/auth/permissions.ts`. The server checks every rule on every request; pages only hide buttons (hiding is not the rule).

## Roles and permissions

- **guest**: not logged in (not stored). **graduate**: every sign-up. **admin**: manages the site; the first admin comes from `npm run seed:admin`, later admins from `/admin`.

| What | Guest | Graduate | Admin |
|---|---|---|---|
| See job postings and announcements | yes | yes | yes |
| See people (`/users`, `GET /api/users…`) | no (→ `/login`) | yes | yes |
| Sign up (`/register`, `POST /api/register`) | yes | no | yes |
| Add a person (`/users/new`, `POST /api/users`) | no | no | yes |
| Change a profile | no | **own** | yes |
| Own account (`/me`, `/api/me…`) | no | yes | yes |
| Delete a user | no | no | yes — never yourself, never the last admin |
| Change a role, admin panel (`/admin`, incl. `/admin/mail`) | no | no | yes — never your own admin role, never the last admin |
| Upload / replace / remove a profile photo (`/me/edit`, `/api/me/photo`, `/api/users/{id}/photo`) | no | **own** | yes (any user's; remove on `/admin/users`) |
| Post a job | no | **own** (you are the owner) | yes |
| Edit / delete a posting | no | **own** | yes (also postings with no owner) |
| Set or change a posting's owner | no | no | yes |
| Apply to a job | no | **self** (body `userId` ignored), never to your own posting | no |
| See applications | no | **own** | all |
| Withdraw an application | no | **own** | yes |
| See a posting's applicants, accept / reject | no | **for your own posting** | yes |
| Post / edit / delete announcements | no | no | yes |

**own** = only your own record; **self** = the applicant is always you.

## Bot check on the forms

`/register`, `/login` and `/forgot-password` show the Cloudflare Turnstile box; their Server Actions call `captchaService.verify` **before anything else** (before saving, before the password is checked, before an email is sent). A failed check shows "We couldn't confirm that you're human. Please try again." (no token: "Please complete the check that you're human, then try again."; Cloudflare too slow: "We couldn't check that you're human. Please try again.") and keeps the typed fields — never the passwords. The API routes `POST /api/register`, `/api/login`, `/api/forgot-password` take `captchaToken` and answer **400** `{ "error": "captcha failed" }` when it is missing or refused (only when captcha is configured). "Send the link again", `/reset-password` and `/verify-email` have no box (the reset and verify links already need a secret token, and resends are rate limited). Keys, test keys and the failure rule: [services.md](services.md#bot-check-cloudflare-turnstile-implemented-week-11).

## Profile photos

Only **the user themself or an admin** may upload, replace or remove a photo (`canChangePhoto` in `lib/auth/permissions.ts`, checked on the server in `lib/controllers/photos.ts` — never trusting the browser). `/me/edit` and `/api/me/photo` always use the logged-in account (no id is sent); `/api/users/{id}/photo` answers **403** `{ "error": "not allowed" }` to anyone else, **401** to a guest. Admins remove a user's photo on `/admin/users` (**Remove photo**, with a confirmation). File rules and Cloudinary: [services.md](services.md#profile-photos-cloudinary-implemented-week-11).

## 401 vs 403

- **401** = "I don't know who you are": `GET /api/users` without a token → `{ "error": "login required" }`.
- **403** = "I know you, the answer is no": a graduate `DELETE /api/users/5` → `{ "error": "not allowed" }`.
- Browser: a guest on a protected page → `/login?next=<page>` (returns after login); a logged-in user without access → the **403 page** ("You don't have access to this page.").
- Auth comes **before** the 404 guard, so a guest gets 401, not 404.

## Sign-up and login

- **`/register`**: name, email, password twice (8+ characters with a letter and a number); graduation year, department, city optional. A new account is always a graduate (`"role":"admin"` in `POST /api/register` is ignored). One account per email (`409` / "An account with this email already exists."). After saving, a **verification email** is sent ([below](#email-verification-and-password-reset)); `POST /api/register` answers 201 with `emailSent: true | false`.
- **`/login`**: a wrong email or password always shows "The email or password is not correct." The right password for an **unverified** email shows "Please verify your email first." with **Send the link again** (API: `403 { "error": "email not verified" }`, only after the password matched). **Forgot your password?** links to `/forgot-password`. After login the token is kept in the **`auth_token` cookie**: 1 day, httpOnly, `SameSite=Lax`, `Secure` in production. You return to `?next=` (only a page of this site), else `/`.
- **Log out** (account menu, a form button): deletes the cookie, shows "You are logged out." once (short-lived flash cookie).
- **API (Postman/Swagger):** `POST /api/login` `{ "email", "password" }` → `{ "token": "eyJ…" }`; send `Authorization: Bearer <token>`; `GET /api/me` → `{ id, name, role }`. In Swagger run `/api/login`, click **Authorize**, paste the token without "Bearer". Postman: store the token with `pm.environment.set("token", pm.response.json().token)` and use Authorization → Bearer Token → `{{token}}`.

```bash
TOKEN=$(curl -s -X POST http://localhost:3000/api/login -H "Content-Type: application/json" \
  -d '{"email":"you@example.com","password":"your-password1"}' | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -s http://localhost:3000/api/me -H "Authorization: Bearer $TOKEN"     # 200 { id, name, role }
curl -i http://localhost:3000/api/users                                    # 401 login required
curl -i -X DELETE http://localhost:3000/api/users/1 -H "Authorization: Bearer $TOKEN"   # 403 for a graduate
```

## Email verification and password reset

"Prove your email": sign up → verification email → `/verify-email?token=…` → log in. Tokens: [`lib/auth/emailTokens.ts`](../lib/auth/emailTokens.ts) (the one place), table `email_tokens` ([database.md](database.md#-migrations), migration 009); emails written and sent by `lib/controllers/accountEmails.ts` through the mail service ([services.md](services.md)).

| Rule | |
|---|---|
| Token | 32 random bytes (base64url), only in the email's link; the database keeps only its **SHA-256 hash**. Never returned or logged |
| Lifetime | verify **24 h**, reset **1 h**; **one use** (`used_at`) |
| New link | cancels (deletes) the user's older unused links of the same purpose |
| Existing users | marked verified by migration 009; the seed and `seed:admin` create verified users |
| Login | unverified → "Please verify your email first." / API 403 `email not verified`, only after the password is right |
| Limit | "Send the link again" and "Forgot password": at most **3 per email per 15 minutes** (in memory, `lib/auth/rateLimit.ts`; resets on restart) → "Please try again in N minutes." / API 429 |

| Page / route | What happens |
|---|---|
| `/register/done` | "Check your inbox" — or, when the mail server didn't take it, "We saved your account, but we couldn't send the link." The account is saved either way; **Send the link again** form (email from a short-lived cookie, `lib/registerNotice.ts`) |
| `/verify-email?token=…` | Valid: email verified, token used, "Your email is verified. You can log in now." + Log in. Invalid / used / expired: "This verification link has already been used." (etc.) + **Send a new link** |
| `/forgot-password` | Email field; **always** "If an account exists for this email, we sent a link." Link: `APP_URL/reset-password?token=…` |
| `/reset-password?token=…` | Looking doesn't use the link. New password + confirm (sign-up rules); on success: password changed, token used, other reset links cancelled, email marked verified, then `/login` with "Your password was changed. You can log in now." Bad link: a clear message + **Ask for a new link** |
| `POST /api/verify-email/resend` `{ email }` | 200 `{ message }` (same for unknown / verified emails) · 400 · 429 · 503 `email not sent` |
| `POST /api/forgot-password` `{ email }` | 200 always the same `{ message }` · 400 · 429 |
| `POST /api/reset-password` `{ token, password, confirmPassword }` | 200 · 400 `validation failed` · 400 `{ "error": "invalid token", "reason": "not valid" \| "already used" \| "expired" }` |

Resend says "We couldn't send the link…" only when an unverified account exists and the mail server failed (the person needs to know); otherwise its answer doesn't tell who has an account.

## Passwords and tokens

- **Password:** only a bcrypt hash with salt (`users.password_hash`, cost 12, `bcryptjs`); never returned, shown or logged.
- **Token:** JWT, HS256, `jose`, signed with `JWT_SECRET`; payload `sub` (user id), `role`, `iat`, `exp` (1 day). Anyone can read a token (signed, not encrypted), so nothing secret is in it. The server reads the role from the **database** on every request. `JWT_SECRET` must be a long random value (`openssl rand -base64 32`); the app refuses an empty, under-32-character or placeholder secret (login then fails with a clear server-log message).
- Code: `lib/auth/token.ts` (sign/verify), `session.ts` (cookie, `getCurrentUser`), `permissions.ts` (rules), `requestUser.ts` (user from the middleware to the controller).

## Make yourself admin

1. In `.env`: `ADMIN_EMAIL=you@example.com`, `ADMIN_PASSWORD=<8+ chars, letter and number>` (`ADMIN_NAME` optional).
2. `npm run seed:admin` or `docker compose --profile seed run --rm seed-admin`. An existing account with that email becomes admin (and gets `ADMIN_PASSWORD` if set); otherwise a new admin is created. Safe to run twice ("…is already an admin. Nothing changed."), never prints the password, refuses the `.env.example` placeholders, works in production.
3. Log in at `/login`, open `/admin` (the **Admin** link shows for admins only).

## Middleware line

`logger → error handler → auth → 404 guard → controller` — details in [middleware.md](middleware.md). Auth (`lib/middleware/auth.ts`): `withAuth` (401), `requireRole` (403), access levels `PUBLIC` / `LOGGED_IN` / `only("admin" | "graduate")`; pages use `requireLogin`, `allowOnly`, `requireAdmin` (redirect to `/login` or the 403 page). "Own" / "self" checks are in the controllers, with the same 403.

## Menus by role

Every menu item is written once in `lib/navigation.ts` and asks the same permission function the server uses, so a link is never shown to someone the page would refuse.

| You are | You see |
|---|---|
| Guest | Home, Jobs, Announcements, Log in, Create account |
| Graduate | Home, Jobs, Announcements, Graduates & students; account menu (initials + name): My profile, My applications, Log out |
| Admin | Home, Jobs, Announcements, Graduates & students, Applications (all); account menu: My profile, Admin, Log out |

The account menu opens from the initials/name (Enter opens, Escape closes). The footer shows the full list plus **About** and **API docs** for everyone. Below 1024px the menu folds into a **Menu** button ([../DESIGN.md](../DESIGN.md#navigation-one-list-by-role)).

## Personal pages and the admin panel

- **`/me`** (logged in; always your data, no id in the address): profile (profile photo on `/me/edit`; edit name, department, city, graduation year; change password with the current one), my applications (status, Withdraw), my job postings with applicants (accept / reject). API: `PATCH /api/me`, `PUT /api/me/password`, `GET /api/me/applications`, `GET /api/me/jobs`. Details: [../ddd.md](../ddd.md#personal-area-me-implemented).
- **`/admin`** (admins only): counts and newest items; users (search, role, edit, delete), postings (owner, edit, delete), applications (status, remove), announcements, and **Mail** (`/admin/mail`: mail connection status and a rate-limited test email, [services.md](services.md#mail-service-implemented-week-11)). An admin can't remove their own admin role or delete themselves; the last admin can never be removed. Details: [../ddd.md](../ddd.md#admin-panel-implemented).

## Env variables

`JWT_SECRET` (signs tokens), `SEED_USER_PASSWORD` (password of every seeded sample user, development only), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` (optional). `.env.example` has placeholders only; never commit `.env`.

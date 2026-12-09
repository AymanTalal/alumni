# Services

A **service** is our own small function that talks to someone else's software (mail company, bot checker, image host). The rest of the code calls the service, never the outside company: one place for the keys, the timeout and the error handling, and a provider can change without touching the callers. Layers: [architecture.md](architecture.md#layers).

**Rules for every service:** lives in `lib/services/`; reads **its own** keys from `.env` (nothing else does); a **5-second timeout**; returns a short result instead of throwing (a mail server being down must never crash a sign-up); logs the error once, without secrets, the recipient or the provider's own text; "not configured" when keys are missing; no HTTP or Next.js code; plain TypeScript (no enums) so scripts can run it.

## Mail service (implemented, Week 11)

`lib/services/mailService.ts` (nodemailer 10.6.0, plain SMTP):

- `sendMail(to, subject, text, html)` → `{ sent: true }` or `{ sent: false, reason }`. Sends one email (plain `text` and `html` both). Validates the recipient address (no spaces / line breaks) and strips line breaks from the subject.
- `checkMail()` → `{ status: "ok" | "down" | "not configured", reason? }`: opens a connection, logs in, closes it, sends nothing. Cached 30 s; a failing check is logged at most once a minute. **Reported** by `GET /api/health` (`ApiHealthController`) as `"mail": "ok" | "down" | "not configured"` — since Week 12 a mail outage **no longer makes health 503**: the status depends only on the app and the database, so a mail outage or a CI machine without mail keys can't block a deploy ([health](#health-what-is-checked-week-12)).
- **Port decides encryption:** 465 = TLS from the first byte; 587 / 2525 / 25 … = STARTTLS, **required** (if the server can't upgrade nothing is sent, so the password never travels in clear).
- Timeout: 5 s for connection and sending together. Reasons are our own words (timeout, login refused, could not connect, TLS, recipient/message not accepted, "could not be sent"). The log line holds the error code and the server's reply code, plus the first reply line with addresses removed — never the password, recipient or message.
- Config is read at call time; a missing key, a bad port or a `replace-with-…` placeholder → "mail is not configured".

**Keys** (`.env`; names only, never commit values): `MAIL_HOST` (SMTP server), `MAIL_PORT`, `MAIL_USER`, `MAIL_PASS`, `MAIL_FROM` (e.g. `IU Alumni <no-reply@example.com>`), `APP_URL` (our site's address, for links inside emails; not read by the service).

**Providers** — switching = changing `.env`, 0 lines of code: Mailtrap sandbox (test inbox that catches every email; port 2525; free plan 50 emails/month) for development; Brevo (real inbox; usually 587; free 300 emails/day) for real delivery. Server name, user and password come from the provider's dashboard; limits are the provider's and can change. The Mailtrap demo domain can only send to your own Mailtrap account email.

**Test it:** `npm run mail:test -- you@example.com` (`scripts/mail-test.mjs` runs the service directly) prints `sent` or the short reason. The test email itself is in `lib/services/testEmail.ts`, shared with the admin page below.

**Admin Mail page (`/admin/mail`, admins only):** a status card (connection from `checkMail`: Connected / Not reachable + short reason / Not configured; the sender `MAIL_FROM` and the mail host, read through `mailSettings()`, which returns only those two — never `MAIL_USER`, `MAIL_PASS` or a token) and **Send a test email** (recipient pre-filled with the admin's own email; sends the same test email through `sendMail` only). Code: `app/admin/mail/page.tsx`, `sendTestEmailAction` in `app/admin/actions.ts`, `lib/controllers/MailTestController.ts`, `lib/views/admin/AdminMailView.tsx` + `MailTestForm.tsx`.
- The recipient is validated as an email (error under the field). The result is a one-time flash: "Test email sent to … Check that inbox." or "We couldn't send the test email: <short reason>."
- **Limit: at most 5 test emails per admin per 10 minutes**, counted by a simple **in-memory** counter in `MailTestController` (resets when the app restarts; each app instance counts on its own). The 6th is refused with "Try again in N minutes".
- The full recipient is never logged: one line `mail test by admin #<id> to a***@example.com: sent | not sent`.

## What mail is used for

| Email | Sent by | Link |
|---|---|---|
| Verify your email (after sign-up, and "Send the link again") | `lib/controllers/accountEmails.ts` | `APP_URL/verify-email?token=…` (24 h, one use) |
| Reset your password ("Forgot your password?") | `lib/controllers/accountEmails.ts` | `APP_URL/reset-password?token=…` (1 h, one use) |
| Test email (`npm run mail:test`, `/admin/mail`) | `scripts/mail-test.mjs`, `MailTestController` | — |

- The controller makes the token (`lib/auth/emailTokens.ts`), writes the email (plain text + simple HTML, BRAND.md voice) and calls `sendMail`; the model stores the hash; the **service only sends** and knows nothing about users or tokens. `APP_URL` is read by `accountEmails.ts` for the link (missing → the email is not sent).
- **When the mail server is down:** the sign-up is still saved; `/register/done` says "We saved your account, but we couldn't send the link." and offers **Send the link again**; `POST /api/register` answers 201 with `emailSent: false`. Rules and pages: [auth.md](auth.md#email-verification-and-password-reset).

## Bot check: Cloudflare Turnstile (implemented, Week 11)

"The browser shows the box, the server decides." The box (`lib/views/ui/CaptchaBox.tsx`, loaded with `next/script`) gives the browser a one-use token, sent with the form as `captchaToken`; `captchaService.verify(token, remoteIp?)` (`lib/services/captchaService.ts`) posts it to Cloudflare's `siteverify` endpoint with `TURNSTILE_SECRET_KEY` and returns `{ ok }` or a short reason (`missing`, `failed`, `unavailable`). It is the only code that talks to Cloudflare or reads the secret; it never throws and never logs the secret or the token (only Cloudflare's error codes).

- **Where:** `/register`, `/login`, `/forgot-password` (their Server Actions check it **before anything else**) and `POST /api/register`, `/api/login`, `/api/forgot-password` (body field `captchaToken`; missing or refused → **400** `{ "error": "captcha failed" }`). Words people see: `lib/captcha.ts`; a failed check keeps the typed fields, never the passwords. Rules per form: [auth.md](auth.md#bot-check-on-the-forms).
- **Keys** (switching = a `.env` change, 0 lines of code): `TURNSTILE_SECRET_KEY` (server only, read at call time) and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (public; built into the page's JavaScript at **build time**, so Docker passes it as a build argument and a change needs `docker compose up --build`). Real keys: Cloudflare dashboard → Turnstile → add a site.
- **Test keys** (Cloudflare's official, work on localhost with no account; in `.env.example`): site key `1x00000000000000000000AA` (always passes), secret `1x0000000000000000000000000000000AA` (always passes), secret `2x0000000000000000000000000000000AA` (always fails). The test box sends the dummy token `XXXX.DUMMY.TOKEN.XXXX`.
- **Not configured** (no secret key) → the check is **skipped** and "captcha not configured" is logged once, so the app runs from zero. No site key → no box is shown.
- **Failure rule:** Cloudflare doesn't answer within **5 seconds** (or can't be reached) → **refused**: "We couldn't check that you're human. Please try again." Skipping would let bots through whenever Cloudflare is slow; the person can just try again.

## Profile photos: Cloudinary (implemented, Week 11)

"Photo in, address out." `lib/services/imageService.ts` (Cloudinary's **signed REST API** through `fetch`; no package): **Cloudinary** stores the photos and serves them from its CDN (`https://res.cloudinary.com/…`), so our server and database keep only the address. It is the only code that talks to Cloudinary or reads its key.

- `upload({ bytes, type })` → `{ url, publicId }` or `{ reason }`. Into the folder **`iu-alumni/avatars`**, cut while uploading to a **400×400 square around the face** (`c_fill,g_face`; the centre when there is no face), so only the small square is stored. **10-second timeout** (a photo is bigger than an email).
- `remove(publicId)` → `{ removed: true }` or `{ removed: false, reason }`. Only files in `iu-alumni/avatars/` (nothing else in the account is touched); "not found" counts as removed. `uploadsConfigured()` → whether the upload field is shown.
- Never throws; logs only the HTTP status or "timeout" — never the key, the secret, the signature or Cloudinary's own text. Each request is signed (SHA-1 of the parameters + the API secret), so the secret never leaves the server.
- **Key** (`.env`, name only, never commit the value): **`CLOUDINARY_URL`** = `cloudinary://<api key>:<api secret>@<cloud name>` (Cloudinary dashboard → Settings → API Keys → "API environment variable"; reveal the secret before copying). Read at call time. Switching account = a `.env` change, 0 lines of code. Docker passes it to the app (`docker-compose.yml`).
- **Not configured** (missing, broken or the `.env.example` placeholder) → uploads say "not configured": `/me/edit` shows a short note instead of the file input, everyone keeps their initials, the rest of the app works. Remove photo still works.
- **Free plan** (Cloudinary's, can change): about **25 credits a month** — 1 credit ≈ 1 GB stored, 1 GB delivered or 1,000 transformations. A 400×400 avatar is ~20–60 KB, so thousands of photos fit. Check usage in the dashboard; photos are in **Media Library → iu-alumni/avatars**.

**The rules** (the steps in `lib/controllers/photos.ts`; the file rules in the User Model; who may in `lib/auth/permissions.ts`):

| Rule | |
|---|---|
| File | **JPEG, PNG or WebP**, told by the file's **real first bytes** (not its name or the browser's type), at most **2 MB**, not empty → else "Please choose a JPEG, PNG or WebP image up to 2 MB." (next to the field; API 400 `validation failed` with `fields.photo`). The browser checks type and size too, only as a quick hint |
| Who | the user themself or an admin ([auth.md](auth.md#profile-photos)); anyone else 403 |
| Replace | upload the new photo → save its address (one transaction) → **then** remove the old one from Cloudinary. If saving fails, the old one stays and the new upload is removed |
| Remove | clears the address (back to initials), then removes the file. Deleting a user removes their photo too |
| Shown | the shared `Avatar` (`lib/views/ui/Avatar.tsx`) through `next/image` (`res.cloudinary.com` allowed in `next.config.ts` `images.remotePatterns`); any other address shows the initials. Everywhere a person's avatar is: header account menu, people cards, profile and person pages, the homepage, admin and applications tables |
| Size of a page's form | Server Actions accept bodies up to 1 MB by default; `next.config.ts` raises it to 4 MB (`experimental.serverActions.bodySizeLimit`) so a slightly-too-big photo still gets our message |

**Where:** `/me/edit` ("Profile photo": preview, Upload, Remove photo with a confirmation), `/admin/users` (an admin's **Remove photo** per user), `POST` / `DELETE /api/me/photo` and `/api/users/{id}/photo` ([api.md](api.md)). The API answers only `photoUrl` — never the public id.

## Health: what is checked (Week 12)

`GET /api/health` is the deploy gate (CI and Render call it; [deploy.md](deploy.md)). **200** = the app runs and the **database** answers (`SELECT 1`, `lib/models/health.ts`); **503** `service unavailable` = the database can't be reached (stopped, or no connection within the pool's 5 s). The services are only **reported**, each through its own service file, never turning the answer into 503:

```json
{ "status": "ok", "database": "ok", "mail": "ok | down | not configured", "photos": "ok | down | not configured", "captcha": "configured | not configured" }
```

`mail`: `checkMail()` (connects and logs in, sends nothing). `photos`: `checkImages()` in `imageService.ts` (Cloudinary's ping with our key, 5 s timeout). Both cached 30 s. `captcha`: `captchaStatus()` — Cloudflare has no ping, so only whether the secret key is set. The answer never says why something is down; the reason is logged on the server.

## Planned

- **Later services (optional):** `notifyService.send` (Telegram bot).

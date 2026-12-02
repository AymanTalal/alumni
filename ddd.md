# 🗂️ Data Design Documentation

> Part of **IU Alumni** — back to the [README](README.md).

---

## 🎯 Purpose

This document describes the data the app works with, the rules the code enforces, and how it is stored in PostgreSQL. The app first kept everything in memory, so — as [🧪 The Forgetting Test](docs/database.md#-the-forgetting-test) showed — all data disappeared whenever the server restarted or the Docker container was removed. This design prepared the move to a real database, and it is now **implemented**: the tables are created by the migrations in `migrations/`, and the Models in `lib/models/` read and write them with **plain, parameterized SQL** through `lib/db.ts` (the `pg` driver, no ORM). The data now survives restarts and `docker compose down`.

The next table, **`job_postings`**, was **designed here first** ("design first, then the code") and is **created by migration `003_create_job_postings`**, with its **Model and rules in `lib/models/jobPosting.ts`**, a **JSON API**, and **pages** at `/jobs` (✅ implemented).

> **Design change — partly implemented (the professor's whiteboard design).** Users apply to job postings through the **`applications` join table** — a **many-to-many** relationship (and since Week 10 a posting has an optional **owner** again, `created_by` — see the next note). The old owner, the `job_postings.user_id` column, was **removed by migration `004_drop_job_postings_user_id`**, and the job-posting code was updated to match (✅ both implemented — job postings are created with `POST /api/jobs`, without any user). The **`applications` table** is created by **migration `005_create_applications`**, with its **Model and rules in `lib/models/application.ts`** and its **JSON API** in `ApiApplicationController` (✅ all implemented); the include is still **planned**. A user's **"jobs"** are the job postings linked to that user through `applications`, and `GET /api/users/{id}` will be able to include them (like `User.find(1, { include: "jobs" })`). **Planned — not implemented yet (Week 7 design):** job postings get new columns (`city`, `description`, `employment_type`, `status`, `deadline`), stricter rules (a required `company`, length limits) that the database also enforces, a 400 answer that lists every broken field, and no applications to a **closed** posting — see [Job posting rules (planned)](#job-posting-rules-planned) and the [planned columns](#-job_postings--implemented-planned-change-new-columns-and-rules). See the [relationship](#users--job-postings-many-to-many-through-applications), [💼 `job_postings`](#-job_postings--implemented-planned-change-new-columns-and-rules), [📝 `applications`](#-applications--implemented-migration-005), the [API](#-api-job-postings-and-applications) and the [🔧 changes needed in the code](#-changes-needed-in-the-code).

> **Week 10: users, roles and login — implemented.** "Who may do what" is decided **once, here**, in [🔐 Users, roles and permissions](#-users-roles-and-permissions), and written once in the code (`lib/auth/permissions.ts`). **The rule is written once. The button is not the rule:** the server checks every rule on every request, and hiding a button protects nothing. ✅ **Task 2:** migration **`007_add_user_roles_and_passwords`** (`role`, `password_hash`, `graduation_year`, one account per email) and **sign-up** ([Sign-up](#sign-up-implemented)). ✅ **Task 3:** **login and logout** — `POST /api/login` giving a JWT, `GET /api/me`, the `/login` page and the login cookie ([Login, token and logout](#login-token-and-logout-implemented)). ✅ **Task 4:** the **auth middleware** (401 / 403) and the permissions on every API route, page and Server Action ([Auth middleware](#auth-middleware-implemented)), and — **decided by the professor** — job postings have an **owner** again, `created_by` (migration **`008_add_job_postings_created_by`**, `ON DELETE SET NULL`; [ownership](#job-posting-ownership-implemented)). ✅ **Task 5:** **`npm run seed:admin`** makes the first admin, the **admin panel** `/admin` ([Admin panel](#admin-panel-implemented)), and question 46: a graduate can't apply to their own posting. ✅ **Task 7:** the **personal area** `/me` (my profile, password, my applications, my job postings — [Personal area](#personal-area-me-implemented)), and question 47: a posting's owner sees its applicants and may accept or reject them.

---

## 💾 Data in the app

All four current entities — **User**, **Announcement**, **JobPosting** and **Application** — are defined as TypeScript types in `lib/models/` and stored in PostgreSQL (tables `users`, `announcements`, `job_postings` and `applications`). The Models turn each table row into the object below — mapping `snake_case` columns to `camelCase` fields — so the controllers, views and API see the same shapes as before the database (with one change: `age` is now a number).

### User — `lib/models/user.ts`

| Field | TypeScript type | Required? | Description |
|---|---|---|---|
| `id` | `number` | Set by the database | Assigned by PostgreSQL (`GENERATED ALWAYS AS IDENTITY`). Clients can't choose it; an `id` sent in a request is ignored |
| `name` | `string` | **Required** | The user's name. Must be a non-empty string |
| `email` | `string` | Optional | Email address. Stored as sent — no format check on the server (the page form uses `type="email"`, which is only checked by the browser) |
| `age` | `number` | Optional | Age as a **whole number** (stored in an `integer` column). Sent as text in form-data (e.g. `"22"`) and checked by the controllers |
| `department` | `string` | Optional | Department, e.g. `"MIS"` |
| `photoUrl` | `string` | Optional | ✅ **Since migration 010.** The profile photo's address at Cloudinary (`photo_url`). Set only by the photo routes and `/me/edit` (never from a create / edit body, never a dynamic field); left out when there is no photo. Its public id (`photo_public_id`) is **never returned** |
| `graduationYear` | `number` | Optional | ✅ **Since migration 007.** The year the person graduated (or will), from 1950 to next year (the `graduation_year` column). Set at **sign-up**; the other create / edit routes and forms don't change it yet. Left out when empty |
| *any other key* | `string` | Optional | **Dynamic fields** — see below |

**Dynamic fields.** The `User` type has an index signature (`[field: string]: string | number | undefined`), so a user can carry **any extra field**. `POST /api/users`, `PUT` and `PATCH` accept *every* text field sent in the form-data (e.g. `city`). `name`, `email`, `age` and `department` go into their own columns; **every other field is stored in the `extra` jsonb column** (e.g. `{"city": "Istanbul"}`) and returned side by side with the columns, so a user looks exactly as flat as before. The pages only use `name`, `email` and `age` in their forms; other fields can only be set through the API, but are kept when a user is edited on the pages.

The `users` table also has `created_at` and `updated_at`, but they are **not returned** with the user (the API kept its old shape).

> ✅ **Implemented (migration 007, Week 10):** every user has a **`role`** (`graduate` or `admin`, default `graduate`) and a **`password_hash`** (a bcrypt hash, never the password itself; `NULL` = no password yet) ([columns](#new-columns-migration-007-implemented)). `role`, `password`, `password_hash` and `confirmPassword` are **not** dynamic fields: the Model never takes them from a sign-up or edit body and never stores them in `extra`. **`password_hash` is never returned** — it isn't in the Model's column list, so no list, lookup, API answer or page can contain it. **`role` isn't returned with a user** (open question 49; `GET /api/me` returns it). ✅ The role is checked by the [auth middleware](#auth-middleware-implemented) (task 4), read from the database on every request.

### Announcement — `lib/models/announcement.ts`

| Field | TypeScript type | Required? | Description |
|---|---|---|---|
| `id` | `number` | Set by the database | Assigned by PostgreSQL (`GENERATED ALWAYS AS IDENTITY`). Clients can't choose it |
| `title` | `string` | **Required** | Title. Must be a non-empty string |
| `content` | `string` | **Required** | Body text. Must be a non-empty string. Text typed in the page's textarea arrives with `\r\n` line breaks |
| `author` | `string` | Optional | **Free text** (e.g. `"Alumni Office"`) — not linked to a User |
| `createdAt` | `string` | Set by the database | ISO date string (e.g. `"2026-10-10T09:30:00.000Z"`) from the `created_at` column, set when the announcement is created |
| `updatedAt` | `string` | Set by the database | ISO date string from `updated_at`, set on create and refreshed on every replace or update |

Unlike users, announcements have a **fixed set of fields**: the Model only stores `title`, `content` and `author`, so any other field sent to the API is ignored.

### JobPosting — `lib/models/jobPosting.ts` (used by the job postings API)

| Field | TypeScript type | Required? | Description |
|---|---|---|---|
| `id` | `number` | Set by the database | Assigned by PostgreSQL (`GENERATED ALWAYS AS IDENTITY`). An `id` in the data is ignored |
| `title` | `string` | **Required** | The job title, **trimmed**; 1–200 characters |
| `company` | `string` | Optional | The hiring company, **trimmed**; at most 200 characters. Left out when empty (`NULL`) |
| `createdAt` | `string` | Set by the database | ISO date string from `created_at` |
| `updatedAt` | `string` | Set by the database | ISO date string from `updated_at`, refreshed on every update |

Like announcements, job postings have a **fixed set of fields**: only `title` and `company` are taken from the data; anything else (`id`, `userId`, `createdBy`, `createdAt`, …) is ignored. **A job posting has an owner** (✅ implemented, migration 008, decided by the professor): `createdBy`, the user who posted it, from the column `created_by` — always the logged-in user, never the data, and left out when the posting has no owner (posted before migration 008, or the owner was deleted). See [Job posting ownership](#job-posting-ownership-implemented). (Migration 004 had removed the old `user_id` owner; there is no `userId` field.)

> **Planned — not implemented yet:** the fields `city`, `description`, `employmentType`, `status` and `deadline` (from the planned columns `city`, `description`, `employment_type`, `status`, `deadline`), `company` becoming **required**, and new limits (`title` 3–120, `company` 1–120 characters). Optional fields with no value stay left out of the JSON, like `company` today; `deadline` is returned as a `"YYYY-MM-DD"` string. See [Job posting rules (planned)](#job-posting-rules-planned).

### Application — `lib/models/application.ts`

| Field | TypeScript type | Required? | Description |
|---|---|---|---|
| `id` | `number` | Set by the database | Assigned by PostgreSQL (`GENERATED ALWAYS AS IDENTITY`). An `id` in the data is ignored |
| `userId` | `number` | **Required** | The applicant (`users.id`). Fixed once the application exists |
| `jobPostingId` | `number` | **Required** | The job posting applied to (`job_postings.id`). Fixed once the application exists; the nested route takes it only from the URL |
| `status` | `string` | Optional (default `pending`) | `pending`, `accepted` or `rejected` — the only field that can change |
| `createdAt` | `string` | Set by the database | ISO date string from `created_at` (when the user applied) |
| `updatedAt` | `string` | Set by the database | ISO date string from `updated_at`, refreshed on every status change |

An application is the **join** between a user and a job posting (many-to-many, see [Relationships](#-relationships)); the pages also read it **joined** with the user's name and email and the posting's title and company. Its rules are in [Application — rules](#application--rules).

---

## 📏 Entities and rules

These are the rules the code enforces **now** (controllers + database constraints).

### User

- **Validation** (in `UserController`, used by both the page and API controllers):
  - Create (`POST /api/users`, the "Add a user" form) and replace (`PUT /api/users/{id}`): `name` is **required** and must be a non-empty string (a name of only spaces is rejected).
  - Partial update (`PATCH /api/users/{id}`, the edit form): `name` may be left out, but if it is sent it can't be blank.
  - `age`, if sent and not empty, must be a **whole number** (`0` or more) — needed since the column is an `integer`.
  - The database also checks `name` (`NOT NULL`, not blank) and `age >= 0`; if it ever rejects a value, the controllers answer **400** with a clear message instead of crashing.
- **What is stored:** values are stored **as sent** — the `trim()` check is only used for validation, so a name like `" Ayman "` keeps its spaces.
- **Empty optional fields:**
  - The "Add a user" form leaves empty fields out entirely (the columns stay `NULL`).
  - The edit form and `PATCH` store a cleared text field as an empty string `""`, as before; a cleared `age` becomes `NULL` (an integer column can't hold `""`).
  - `PUT` replaces the whole user: columns not sent become `NULL` and `extra` is replaced.
  - `NULL` columns are left out of the returned user, like fields that were never sent.
- **Ids:** assigned by PostgreSQL. Ids only go up and are **never reused**, even after a restart (the old in-memory counter restarted at 1). `--fresh` seeding resets them on purpose (`RESTART IDENTITY`). An id in a URL that isn't a whole number (`abc`, `1.5`) is answered with **404**, as before (job postings and applications answer **400** — to be made consistent in the validation task, question 10).
- **Timestamps:** `created_at` and `updated_at` exist in the table (`updated_at` is set to `now()` on every replace / update), but aren't returned.
- **Order:** `getAllUsers()` returns users oldest first (`ORDER BY id`), as before.
- **Uniqueness:** ✅ **one account per email, in any letter case** (since migration 007: the unique index `users_email_lower_key` on `lower(email)`; `NULL` and empty emails don't count). Two users can still have the same name. Through `POST /api/users`, `PUT` / `PATCH` and the user forms, a taken email is refused by the database and answered like any duplicate (**400** on the API, "That value is already in use." on the pages); `POST /api/register` answers **409**.
- **Never stored from a request:** `role`, `password`, `password_hash`, `confirmPassword` (✅ since migration 007). `graduationYear` is set only by sign-up for now.

### User sign-up — rules (implemented)

> ✅ **Implemented (Week 10, task 2) in the Model**, in one place: `validateRegistration` and `registerUser` in `lib/models/user.ts`, used by **both** `POST /api/register` and the `/register` page. Every broken field is reported **at once**, each with a message in the BRAND.md voice that the page shows next to its field and the API returns in `fields`.

| Field | Rule | Message |
|---|---|---|
| `name` | **Required**, trimmed, **2 to 100** characters | "Enter your name (2 to 100 characters)." |
| `email` | **Required**, trimmed and stored in **lower case**, a valid address (`something@something.something`, no spaces), at most 254 characters | "Enter your email address." / "Enter a valid email address, like name@example.com." |
| `password` | **Required**, at least **8** characters with at least **one letter and one number**, at most **72 bytes** (bcrypt only reads 72). Never trimmed, never stored or logged as text | "Choose a password." / "Use at least 8 characters, with at least one letter and one number." |
| `confirmPassword` | **Required**, the same as `password` | "Type your password again." / "The passwords don't match." |
| `graduationYear` | Optional; a whole number (a number in JSON, text like `"2024"` in a form) from **1950** to **next year** (Istanbul time) | "Enter a year from 1950 to 2027, or leave it empty." |
| `department`, `city` | Optional, trimmed, at most 100 characters; empty → not stored. `city` goes into `extra`, like before | "The department can be at most 100 characters." |
| `role`, `id`, `password_hash`, anything else | **Ignored.** A new user is **always a graduate** | — |

- **Hashing:** the password is hashed with **bcryptjs** (salted, cost 12) before the insert; only the hash is stored.
- **A taken email** is found by the **database** (the unique index, error `23505` on `users_email_lower_key`), not by a query before the insert, so two sign-ups at the same moment can't both get it. The Model turns it into `{ error: "email-taken" }` → **409** `"An account with this email already exists."` (API), the same sentence **under the email field** (page). Any other database error goes on to the error handler (API) or becomes "We couldn't save your changes. Please try again." (page).
- **Results:** `{ user }` (without `password_hash`) · `{ error: "validation", fields }` · `{ error: "email-taken", message }`.

### Announcement

- **Validation** (in `AnnouncementController.validateAnnouncement`, used by both the page and API controllers):
  - Create (`POST /api/announcements`, the "Add an announcement" form) and replace (`PUT`): `title` **and** `content` are **required** and must be non-empty strings.
  - Partial update (`PATCH`, the edit form): `title` and `content` may be left out, but can't be blank if sent.
  - `author` is not validated. The database also checks `title` and `content` (`NOT NULL`, not blank).
- **What is stored:** values are stored as sent (not trimmed). Only `title`, `content` and `author` are kept.
- **Empty optional fields:** the create form leaves an empty `author` out (`NULL`); the edit form and `PATCH` store a cleared `author` as `""`; `PUT` sets `author` to `NULL` if it isn't sent.
- **Ids:** assigned by PostgreSQL, never reused. An id in a URL must be a whole number (`/^\d+$/`); otherwise the API answers **400** (users answer **404** for the same case — kept as before).
- **Timestamps:** `created_at` and `updated_at` default to `now()` in the database. `created_at` never changes; every replace and update sets `updated_at = now()` in its `UPDATE` query.
- **Order:** `getAllAnnouncements()` returns the newest first (`ORDER BY created_at DESC, id DESC`).

### JobPosting — rules

> Unlike users and announcements, whose rules live in the controllers, **the job posting rules live in the Model** (`lib/models/jobPosting.ts`), in one function — `validateJobPosting` — used by both create and update, so each rule exists once.
>
> These are the rules **implemented today**. They will be replaced by the [Job posting rules (planned)](#job-posting-rules-planned) below (Week 7 design, not implemented yet).

- **`title`:** required when creating. It must be text; it is **trimmed**, must not be empty after trimming, and can be at most **200** characters. On update it may be left out (it stays as it is), but if it is sent the same rules apply.
- **`company`:** optional. If sent it must be text; it is **trimmed** and can be at most **200** characters. An empty company (`""` or only spaces) means "no company" and is stored as `NULL`.
- **Valid ids only.** A posting id that isn't a whole number greater than 0 (`"abc"`, `"1.5"`, `-2`, `0`, or a number too large for an id) is reported as an invalid id — no query is run.
- **The owner** *(✅ implemented, migration 008)*. `createJobPosting(data, ownerId)` takes the owner as its own argument — the controller passes the logged-in user — and `updateJobPosting` never changes it; an owner id that no longer exists is refused by the foreign key (`23503` → 400). WHO may edit or delete is checked by the controllers ([ownership](#job-posting-ownership-implemented)). (Migration 004 had removed the old `user_id` owner and its rules; the new owner is optional.)
- **How problems are reported.** The Model returns a result instead of throwing, and `ApiJobPostingController` turns each result into an HTTP status (**implemented**):

  | Result | Meaning | HTTP response |
  |---|---|---|
  | `{ jobPosting }` / `{ jobPostings }` | Success | 200 (read, update) / 201 (create) |
  | `true` from `deleteJobPosting` | Deleted | **204**, no body |
  | `{ error: "validation", message }` | A rule above is broken, e.g. `"title" can't be empty` | 400 with that message |
  | `{ error: "invalid-id", message }` | The id can't match a row, e.g. `Job posting id "abc" is not a valid number` | 400 with that message |
  | `{ error: "not-found", message }` / `false` from delete | The posting doesn't exist | 404 `{"error": "not found", "reason": "No job posting with id …"}` (usually already answered by the [404 guard](#error-shapes-of-the-json-api)) |

  `deleteJobPosting` returns `true` (deleted) or `false` (not found), or an invalid-id result.
- **Database errors aren't swallowed.** The Model doesn't catch any other database error: it goes on to the **error handler** middleware, which logs it once and answers **503** `{"error": "service unavailable", "reason": "The database is not reachable. Try again later."}` if the database can't be reached, otherwise **500** `{"error": "internal error"}` (see [Error shapes](#error-shapes-of-the-json-api)).
- **Deleting a user no longer deletes job postings** *(✅ implemented by migration 004 — the `ON DELETE CASCADE` foreign key went with `user_id`)*. Since migration 005, deleting a user deletes only their applications (`ON DELETE CASCADE` on `applications.user_id`).
- **Order:** postings are listed newest first (`ORDER BY created_at DESC, id DESC`).

### Job posting rules (planned)

> **Planned — not implemented yet (Week 7 design).** `ddd.md` is the source of truth: the migration (`006`) and the code come in later tasks (see [🔧 Planned: job posting fields and rules](#planned-job-posting-fields-and-rules)). Until then, the [rules above](#jobposting--rules) are what the app does. Like today, the rules will live in **one place in the Model** (`validateJobPosting` in `lib/models/jobPosting.ts`), and the database will protect the same data a second time.

| # | Rule | Enforced in | What the API answers |
|---|---|---|---|
| 1 | **Text is trimmed.** Every text value has its surrounding spaces removed before it is checked and stored. A field with **only spaces counts as empty**. | Model (trims); database (its length checks use `btrim`, so a space-only value can't pass) | — (part of the other rules) |
| 2 | **Every field must be text** — `title`, `company`, `city`, `description`; `employment_type`, `status` and `deadline` are text in their own formats (rule 7). A number, `true`, a list or an object is refused. (Form-data always sends text, so this matters for JSON bodies.) | Model | **400** — that field gets e.g. `"must be text"` |
| 3 | **`title`: required, 3 to 120 characters** (after trimming). | Model and database (`NOT NULL`, `CHECK`) | **400** — e.g. `"title": "must be 3 to 120 characters"` |
| 4 | **`company`: required, at most 120 characters** (after trimming; required means at least 1). **A change:** today `company` is optional. | Model and database (`NOT NULL`, `CHECK`) | **400** — e.g. `"company": "is required"` |
| 5 | **`city`: optional, at most 80 characters.** An empty or space-only city is stored as **no value (`NULL`)**. | Model (empty → `NULL`); database (`CHECK`: `NULL` or 1–80 characters) | **400** — e.g. `"city": "can be at most 80 characters"` |
| 6 | **`description`: optional, at most 2000 characters, at least 10 when given.** An empty or space-only description is stored as **no value (`NULL`)**. | Model (empty → `NULL`); database (`CHECK`: `NULL` or 10–2000 characters) | **400** — e.g. `"description": "must be 10 to 2000 characters"` |
| 7 | **`employment_type`** accepts only `full-time`, `part-time`, `internship`, `contract` (default `full-time`). **`status`** accepts only `open`, `closed` (default `open`). Both are compared **exactly** after trimming (lower case). **`deadline`** is optional; when given it must be a **real date** written `YYYY-MM-DD` (`2027-02-30` is refused) and **not in the past** — "today" is the date in **Istanbul time (`Europe/Istanbul`)** (✅ confirmed, question 33). The deadline is checked **only when it is set or changed** (see below); an update may **not** set a past deadline (✅ confirmed, question 32). | `employment_type`, `status`: model and database (`CHECK`). `deadline` format: model and database (the `date` type). "Not in the past": **model only** — a `CHECK` can't compare with today's date reliably (it would only be checked on insert / update, and an old row would become "invalid" just by time passing) | **400** — e.g. `"status": "must be one of: open, closed"`, `"deadline": "can't be in the past"` |
| 8 | **The 400 answer lists ALL broken fields at once**, not only the first, as `{ "error": "validation failed", "fields": { "title": "...", "company": "..." } }`. | Model (collects every problem) → controller (`ApiJobPostingController`, and the page controller for the forms) | **400** in that shape. ✅ **Confirmed as the target shape for ALL APIs** (question 35): it will be applied to every API through the **validation middleware** in a later Week 7 task. Until then, the other APIs keep `{ "error": "<message>" }`; a body that isn't JSON / form-data and an invalid id keep `{ "error": "…" }` too |
| 9 | **The database also protects the data:** `NOT NULL` on `title` and `company`, and `CHECK` constraints on the lengths, `employment_type` and `status`. Two layers: the Model gives **clear messages**; the database protects against bad data **from anywhere** (a script, `psql`, a bug). | Database (migration 006) | Should never happen through the API, because the Model checks first. If it does, the shared helper answers **400** (`23514` check, `23502` not null) as today |
| 10 | **Unknown fields are ignored:** `id`, `userId`, `createdAt`, `updatedAt` and anything else in the body. | Model (reads only the known fields) | — (like today) |

**When the rules apply.**

- **Create (`POST /api/jobs`, the `/jobs/new` form):** every rule. `title` and `company` must be sent; `employment_type` and `status` get their defaults (`full-time`, `open`) when left out; `city`, `description` and `deadline` may be left out. A `deadline` that is given must not be in the past.
- **Partial update (`PATCH /api/jobs/{id}`, the edit form):** **only the fields sent are checked**, and **the result must still be valid** — the Model merges the sent fields into the stored posting and the merged posting must pass the rules. So `title` and `company` can be changed but **not emptied**; sending an empty `city` or `description` clears it (`NULL`); sending an empty `deadline` clears it. **The deadline is checked only when it is set or changed:** if the sent `deadline` equals the stored one, the "not in the past" rule is skipped — needed because the edit form sends **every** field, so a posting whose deadline has passed can still have its title fixed.
- **Delete (`DELETE /api/jobs/{id}`, the Delete buttons):** **no rules** — only the usual valid-id check. Open and closed postings can both be deleted (their applications go with them, `ON DELETE CASCADE`).

**Closed postings.** `status: closed` stops **new applications** (see the [planned Application rule](#application--rules)); the posting itself can still be read, edited (also reopened with `status: open`) and deleted. **The deadline is informational only** (✅ confirmed, question 34): it never closes a posting by itself — **only `status: closed` blocks applications**.

**Considered and left out for now: no duplicate `title` + `company` + `city`.** A unique rule on these three would stop accidental double postings, but two real postings can share them (e.g. two "Backend Developer Intern" places at the same company and city in different terms), so it is not part of this design (open question 36).

### Application — rules

> ✅ **Implemented in the Model** (`lib/models/application.ts`), like the job posting rules: the data and its rules live in one place. ✅ **Routes implemented:** `ApiApplicationController` turns each result into the HTTP code below (see the [API](#-api-job-postings-and-applications)). ✅ **Pages implemented:** `ApplicationController` (page side) turns the same results into messages on `/jobs/{id}`, e.g. "User already applied to this job posting".

- **`userId` and `jobPostingId`:** both required when creating. Each must be a whole number greater than 0, sent as a number or as text (e.g. `3` or `"3"`). A missing one is a validation error; anything else that isn't a valid id (`"abc"`, `0`, `-2`, `1.5`) is reported as an **invalid id** — no query is run.
- **`status`:** optional when creating — it **defaults to `pending`**. If sent it must be **exactly** `pending`, `accepted` or `rejected` (no trimming, no capitals); anything else is a validation error. The list is `APPLICATION_STATUSES`, the same values as the table's `CHECK`.
- **Ignored fields:** only `userId`, `jobPostingId` and `status` are read; `id`, `createdAt`, `updatedAt` or anything else in the data is ignored.
- **The user and the job posting must exist**, and **a user can apply to a posting only once.** These are checked by the **database**, not by a query before the insert: the foreign keys reject a missing user or posting (`23503`) and `UNIQUE (user_id, job_posting_id)` rejects a second application (`23505`). The Model reads the **constraint name** of the error and turns it into a clear result. Because the database does the check, two requests at the same time can't create a duplicate (✅ verified: 5 parallel creates of the same pair gave 1 success and 4 "already applied").
- **Closed postings take no new applications** *(**Planned — not implemented yet**, Week 7 design)*. Applying to a job posting whose `status` is `closed` is refused with **409** `"Job posting is closed"`. The check belongs in the **same SQL statement as the insert** (e.g. `INSERT … SELECT … FROM job_postings WHERE id = $2 AND status = 'open'`), so a posting closed at the same moment can't slip through; when no row is inserted, the Model tells "not found" and "closed" apart. The **deadline is informational only**: a passed deadline does **not** refuse an application. Applications that already exist are not changed when a posting is closed (open question 37).
- **Only the status can change.** `updateApplicationStatus(id, status)` takes nothing else, and its SQL only sets `status` and `updated_at = now()`: the user and the job posting of an application are **fixed** once it is created.
- **Functions:** `createApplication({ userId, jobPostingId, status? })`, `getAllApplications()`, `getApplicationsByJobPostingId(jobPostingId)` (a posting's applicants), `getApplicationsByUserId(userId)` (what a user applied to), `getApplicationById(id)`, `updateApplicationStatus(id, status)`, `deleteApplication(id)`, and for the pages two **read-only joins** with no rules of their own: `getApplicationsWithUsersByJobPostingId(jobPostingId)` (each application with its applicant's `id`, `name`, `email`) and `getApplicationsWithJobPostingsByUserId(userId)` (each with its job posting's `id`, `title`, `company`), and `getAllApplicationsWithDetails()` (every application with both, for `/applications`). Every list is **newest first** (`ORDER BY created_at DESC, id DESC`). The two "by" lists check that the user / posting exists, so a missing one gives "not found" while an existing one with no applications gives `[]`.
- **How problems are reported** (a result instead of throwing, like the JobPosting Model):

  | Result | Meaning | HTTP response |
  |---|---|---|
  | `{ application }` / `{ applications }` | Success | 200 (read, update) / 201 (create) |
  | `true` / `false` from `deleteApplication` | Deleted / no application with this id | **204** / 404 |
  | `{ error: "validation", message }` | A rule is broken, e.g. `"status" must be one of: pending, accepted, rejected` | **400** |
  | `{ error: "invalid-id", message }` | An id can't match a row, e.g. `User id "abc" is not a valid number` | **400** |
  | `{ error: "not-found", message }` | The application doesn't exist | **404** `{"error": "not found", "reason": "No application with id …"}` |
  | `{ error: "user-not-found", message }` | The user doesn't exist (`23503` on `applications_user_id_fkey`) | **404** `{"error": "not found", "reason": "No user with id …"}` |
  | `{ error: "job-posting-not-found", message }` | The job posting doesn't exist (`23503` on `applications_job_posting_id_fkey`) | **404** `{"error": "not found", "reason": "No job posting with id …"}` |
  | `{ error: "already-applied", message }` | This user already applied to this posting (`23505` on `applications_user_id_job_posting_id_key`) | **409** `"User already applied to this job posting"` |
  | `{ error: "job-posting-closed", message }` | **Planned — not implemented yet.** The job posting's `status` is `closed` | **409** `"Job posting is closed"` |
- **Database errors aren't swallowed.** Any other database error is not caught by the Model: it goes on to the **error handler** middleware (→ **503** if the database can't be reached, otherwise **500** `{"error": "internal error"}`, logged once), like the other models.

---

## 🔐 Users, roles and permissions

> **Week 10 — implemented** (the open questions below stay open). ✅ migration `007` (the `role`, `password_hash` and `graduation_year` columns, one account per email), ✅ **sign-up** ([below](#sign-up-implemented)), ✅ **login, the token and logout** ([below](#login-token-and-logout-implemented)), ✅ the **auth middleware** and the permissions on **every API route, page and Server Action** ([below](#auth-middleware-implemented)), ✅ **job posting ownership** (migration `008`, [below](#job-posting-ownership-implemented)), and ✅ the first admin (`npm run seed:admin`) and the **admin panel** ([below](#admin-panel-implemented)). Rows marked **Proposal — for review** are not on the Week 10 slide and wait for the professor's OK; they are implemented as written.

**"Who may do what" is decided once, here** — and written once in the code, in **`lib/auth/permissions.ts`** (one small function per rule: `canEditUser`, `canEditJobPosting`, `canApply`, …). **The rule is written once. The button is not the rule:** the **server checks every rule** on every request (API routes, page loads and Server Actions alike), by asking those functions. The pages also hide the buttons a user can't use, but that is only a convenience — hiding a button protects nothing, because anyone can send the request with `curl`.

### Roles

| Role | Who | Stored? |
|---|---|---|
| **guest** | Anyone who is **not logged in** (no token, or a token that isn't valid) | **No** — a guest is not a row in the database; "guest" only means "the request carries no valid token" |
| **graduate** | A **logged-in** user. The **default role** for every sign-up | Yes — `users.role = 'graduate'` |
| **admin** | A **logged-in** user with **full management rights** | Yes — `users.role = 'admin'` |

- **Signing up never makes an admin** (✅ implemented). A sign-up body with `"role": "admin"` (or any `role`) is **ignored**: the new user is **always a graduate**. The `role` is never read from a request body (sign-up, `POST /api/users`, `PUT`, `PATCH`) and never stored in `extra`.
- **"graduate" is the name of a role (what a user may do), not a fact about their studies.** The `users` table has no field telling graduates and current students apart for existing users (open question 38); a current student who signs up also gets the role `graduate`.
- **The first admin** (✅ implemented, task 5): **`npm run seed:admin`** (`scripts/seed-admin.mjs`; in Docker `docker compose --profile seed run --rm seed-admin`) reads **`ADMIN_EMAIL`** and **`ADMIN_PASSWORD`** (and an optional `ADMIN_NAME`) from **`.env`** (never committed; `.env.example` holds placeholders). If a user with that email exists, it **promotes** them to admin and — only if `ADMIN_PASSWORD` is set — makes that their password; otherwise it **creates** the account as admin (then `ADMIN_PASSWORD` is required). It is **safe to run again** (an admin stays an admin; the password is written only when it differs from the stored hash, so a second run changes nothing — ✅ tested), **never prints the password**, refuses an empty, short (under 8 characters, or without a letter and a number) or **placeholder** password and a placeholder email, and — unlike the normal seed — **also runs in production** (question 39). Everything happens in one transaction (`SELECT … FOR UPDATE`). Other admins are made in the [admin panel](#admin-panel-implemented) (question 48).

### Sign-up (implemented)

> ✅ **Implemented (Week 10, task 2).** For guests — and admins (adding someone who has no account yet); a logged-in graduate gets **403** (✅ task 4). The rules are the [User sign-up rules](#user-sign-up--rules-implemented) in the Model.

| Where | What it does | Answers |
|---|---|---|
| `POST /api/register` (JSON or form-data) | Creates a **graduate** with a hashed password. Wrapped in `withApiMiddleware` (logger → error handler → auth, which passes on who is logged in, if anyone) | **201** + the new user (no `password_hash`) · **400** `{ "error": "validation failed", "fields": { … } }` with every broken field · **400** `{ "error": "Request body must be JSON or form-data" }` · **403** `{ "error": "not allowed" }` for a logged-in graduate · **409** `{ "error": "An account with this email already exists." }` · 503 / 500 |
| `/register` (page) | The **Create an account** form (name, email, password, confirm password, graduation year, department, city) in one Panel, with one primary button **Create account**. Each error under its field; after an error every field keeps its value **except the two passwords**, which come back empty. A logged-in graduate sees the 403 page | On success a redirect to **`/register/done`** ("Your account is ready. You can log in now.", with a **Log in** button to `/login`) — a **303** when the form was sent without JavaScript |
| Site header | For a guest: **Log in** and a **Create account** link (a secondary button) on every page | — |

### Who may do what (implemented)

> ✅ **Implemented (Week 10, task 4)** on every API route, page and Server Action, through `lib/auth/permissions.ts` and the [auth middleware](#auth-middleware-implemented). ✅ Tested: 49 API checks (guest, graduate, admin) and 23 browser checks.

**The permissions table (the Week 10 slide):**

| action | guest | graduate | admin |
|---|---|---|---|
| see job postings | yes | yes | yes |
| see users | no | yes | yes |
| sign up | yes | no | yes |
| change a profile | no | own | yes |
| delete a user | no | no | yes (never themselves) |
| post a job | no | own | yes |
| apply to a job | no | self (never to their own posting — Q46) | no |

- **"own"** — **only their own record.** A graduate may change **their own** profile (the user whose `id` is the logged-in user's id), and may post a job **as themselves** — the new posting's owner is the logged-in user. Any other record gives **403** `{ "error": "not allowed" }`.
- **"self"** — **the applicant is always the logged-in user.** A `userId` in the body of `POST /api/jobs/{id}/applications` is **ignored** (and so is a `status`: a new application is always `pending`); nobody can apply on behalf of someone else. An admin **can't** apply (they manage applications, they don't make them). ✅ **Question 46 (decided, task 5): a graduate may NOT apply to their own job posting** — `POST /api/jobs/{id}/applications` answers **403** `{ "error": "not allowed" }`, and the posting's page shows **"You can't apply to your own job posting."** instead of the Apply button (`canApplyTo` in `lib/auth/permissions.ts`).
- **"sign up: graduate no"** — a logged-in graduate can't create other users (**403**); an admin can, e.g. to add someone who has no account yet (also through `/users/new` and `POST /api/users`, admin only).

**Rows the slide does not cover — Proposal — for review** (implemented as written):

| action | guest | graduate | admin |
|---|---|---|---|
| see announcements | yes | yes | yes |
| post, edit or delete an announcement | no | no | yes |
| see applications | no | own (the ones they made) | yes (all) |
| see a posting's applicants (names) | no | **their own posting** (✅ Q47, task 7) | yes |
| withdraw an application (delete it) | no | own | yes |
| change an application's status | no | **for their own posting** — accept / reject (✅ Q47, task 7) | yes |
| see and edit their own account (`/me`) | no | yes — name, department, city, graduation year, password; **not** the email or the role | yes |
| edit or delete a job posting | no | own (they are its owner) | yes (any posting, also ownerless ones) |

**The same rules, route by route** (✅ implemented; every route also keeps its 400 / 404 / 503 / 500 answers). "401" = the guest gets `{ "error": "login required" }`; "403" = `{ "error": "not allowed" }`. "Access" is what the route file gives the middleware line (`PUBLIC`, `LOGGED_IN`, `only("admin")`, `only("graduate")`):

| Route (API) and page | guest | graduate | admin | Checked where |
|---|---|---|---|---|
| `GET /api/jobs`, `GET /api/jobs/{id}`; `/jobs`, `/jobs/{id}` | yes | yes | yes | — (`PUBLIC`) |
| `GET /api/users`, `GET /api/users/{id}`; `/users`, `/users/{id}` | 401 / → `/login` | yes | yes | auth middleware (`LOGGED_IN`); pages `requireLogin` |
| `POST /api/register`; `/register` (sign up) | yes | 403 | yes | controller / page (`canSignUp`) |
| `POST /api/users`; `/users/new` (add a person to the directory) | 401 | 403 | yes | auth middleware (`only("admin")`); page `allowOnly(canAddUser)` |
| `PUT` / `PATCH /api/users/{id}`; `/users/{id}/edit` | 401 | own `{id}`, else 403 | yes | controller (`canEditUser`: `{id}` = the token's user) |
| `DELETE /api/users/{id}`; the Delete button on `/users/{id}` and in `/admin/users` | 401 | 403 | yes — never themselves (403, "You can't delete your own account."), never the last admin (409) | auth middleware (`only("admin")`); controller (`canDeleteUser`); Model (last admin, in a transaction) |
| `/admin`, `/admin/users`, `/admin/jobs`, `/admin/applications`, `/admin/announcements` and their Server Actions | → `/login?next=…` | the 403 page | yes | pages and actions: `requireAdmin` (`canUseAdmin`) |
| Change a role (the admin users table) | — | — | yes — never their own admin role, never the last admin | Server Action `requireAdmin`; controller (`canChangeRole`); Model (`setUserRole`, last admin) |
| Set or change a posting's owner (the admin job postings table) | — | — | yes | Server Action `requireAdmin`; controller (`canSetJobPostingOwner`) |
| `POST /api/jobs`; `/jobs/new` | 401 | yes — owner = themselves | yes — owner = themselves | controller (owner from the token) |
| `POST /api/users/{id}/jobs` (✅ re-added) | 401 | only when `{id}` is themselves, else 403 | yes — owner = `{id}` | controller (`canPostJobFor`) |
| `PATCH` / `DELETE /api/jobs/{id}`; `/jobs/{id}/edit`, Delete | 401 | own posting (`created_by` = themselves), else 403 | yes, any posting | controller (`canEditJobPosting`, reads `created_by`) |
| `POST /api/jobs/{id}/applications`; **Apply** on `/jobs/{id}` | 401 / "Log in to apply" | self (`userId` and `status` ignored); **403 for their own posting** (Q46) | 403 | auth middleware (`only("graduate")`) + controller (applicant from the token) |
| `GET /api/jobs/{id}/applications`; the Applicants panel on `/jobs/{id}` and under My job postings | 401 / not shown | **the posting's owner**, else 403 / not shown | yes | auth middleware (`LOGGED_IN`); controller / page (`canSeeApplicants(viewer, posting)`) |
| `GET /api/users/{id}/applications`; the panel on `/users/{id}` | 401 | own `{id}`, else 403 / not shown | yes | controller (`canSeeApplicationsOf`) |
| `GET /api/applications`; `/applications` | 401 / → `/login` | **only their own** in the list (filtered, not 403) | all | controller / Model (`WHERE a.user_id = $1`) |
| `GET /api/applications/{id}` | 401 | own, else 403 | yes | controller |
| `PATCH /api/applications/{id}` (status) | 401 | **the owner of the posting it is for**, else 403 | yes | auth middleware (`LOGGED_IN`); controller (`canChangeApplicationStatus(viewer, posting)`) |
| `DELETE /api/applications/{id}` (withdraw) | 401 | own, else 403 | yes | controller (`canWithdrawApplication`) |
| `GET /api/announcements`, `GET /api/announcements/{id}`; `/announcements`, `/announcements/{id}` | yes | yes | yes | — (`PUBLIC`) |
| `POST` / `PUT` / `PATCH` / `DELETE /api/announcements…`; `/announcements/new`, edit, Delete | 401 | 403 | yes | auth middleware (`only("admin")`); pages `allowOnly` |
| `POST /api/login`; `/login` | yes | yes | yes | — (`PUBLIC`) |
| `GET /api/me` | 401 | yes | yes | auth middleware (`LOGGED_IN`) |
| `PATCH /api/me`, `PUT /api/me/password`, `GET /api/me/applications`, `GET /api/me/jobs`; `/me`, `/me/edit`, `/me/applications`, `/me/jobs` | 401 / → `/login?next=…` | yes — **always their own** | yes — their own | auth middleware (`LOGGED_IN`) / `requireLogin`; the account comes from the login, never from the URL or the body |
| `GET /api/health`, the Swagger page `/api/swagger`, the demo routes `/hello…` and `/sum…`, `/`, `/about` | yes | yes | yes | — (public; the homepage leaves out the people sections for guests) |

**Pages and Server Actions** follow the same table (✅ implemented). A guest who opens a page that needs a login is **redirected to `/login?next=<the page>`**, and comes back there after logging in. A logged-in user who opens a page they may not use sees the designed **403 page** ("You don't have access to this page.", with a button home — `app/forbidden.tsx`, through Next.js's `forbidden()`). **Every Server Action checks again** before it calls the Model — a form that isn't shown can still be posted: it asks who is logged in (`requireLogin`), and the page controller asks the permission function, answering "You don't have permission to do that." in the form when the answer is no.

**What each viewer sees (the buttons are hidden, the server still checks):** a guest sees no people anywhere (`/users` asks to log in; the homepage leaves out "Recently joined", "Meet our community" and "People by department" — the counts stay; its primary button becomes **Create an account**), and "Log in to apply" on a job posting. A graduate sees **Edit** only on their own profile and their own postings, **Apply for this job** (or their application with **Withdraw**) on a posting, and only their own applications on `/applications` ("Your applications"). An admin sees every Edit / Delete, **Add a graduate**, **Post an announcement**, the Applicants panel and the status forms.

### Personal area: /me (implemented)

> ✅ **Implemented (Week 10, task 7).** The logged-in user's own pages and API. **The data always comes from the logged-in user** — the token (API) or the login cookie (pages, Server Actions) — **never from an id in the URL or the body**: `/me` has no id, and an `id`, `userId` or `?userId=` sent anyway is ignored (✅ tested: another user's id in the body or the address still shows and changes only your own account). A guest is sent to `/login?next=/me…` (pages) or gets 401 (API). The rules live in the Models and `lib/auth/permissions.ts` (`canUseOwnAccount`, `canWithdrawApplication`, `canEditJobPosting`, `canSeeApplicants`, `canChangeApplicationStatus`).

| Page | What it shows and does | API |
|---|---|---|
| `/me` — **My profile** | My name, email, role, department, city and graduation year ("Not given" when empty); **Edit my profile**; the **Change password** form — the current password, the new one twice (the sign-up rules); a wrong current password → "The current password is not correct." | `GET /api/me`, `PUT /api/me/password` → 204 / 400 |
| `/me/edit` | Edit **name, department, city, graduation year** (the sign-up rules; an empty optional field clears it). **Not the email** — decided: the email is how you log in (and one account per email), so it stays as it is here; an admin can still edit it. **Not the role** — an admin's decision | `PATCH /api/me` → 200 / 400 (only the fields sent; `email`, `role`, `password`, `id` ignored) |
| `/me/applications` — **My applications** | Each posting I applied to (a link), the status badge, the date, **Withdraw** (asks first) | `GET /api/me/applications` |
| `/me/jobs` — **My job postings** | The postings I own: the applications count, **Edit**, **Delete**, and their **applicants** (name, email, status, date) with the status form; **Post a job** is the one primary button | `GET /api/me/jobs` (each posting with `applicationCount` and `applicants`) |

**Question 47 (decided, task 7): the owner of a posting may see its applicants and change their status** (pending / accepted / rejected) — on `/me/jobs`, on the posting's page (the Applicants panel) and through `GET /api/jobs/{id}/applications` and `PATCH /api/applications/{id}`. The owner may **not remove** an application: withdrawing stays the applicant's (or an admin's). An admin keeps every right.

**Changing the password** writes only the new bcrypt hash. Tokens that already exist stay valid until they expire (a JWT can't be cancelled — question 42); the next login needs the new password (✅ tested: the old one gets 401).

Built from `app/me/` (the pages and `actions.ts`), `lib/controllers/MeController.ts`, `lib/controllers/ApiMeController.ts`, `app/api/me/` (`PATCH`, and `password/`, `applications/`, `jobs/`), the views in `lib/views/me/`, the shared `SubNav` (the tabs, from `ME_TABS` in `lib/navigation.ts`), and the Model functions `updateOwnProfile`, `changePassword` (`lib/models/user.ts`, using the same field rules as sign-up), `getApplicationsToPostingsOf` and the owner filter of `getJobPostingsForAdmin`.

### Admin panel (implemented)

> ✅ **Implemented (Week 10, task 5).** `/admin` — **admins only**: a guest goes to `/login?next=/admin…`, a graduate gets the 403 page (✅ tested on every admin page). Every page and every Server Action calls **`requireAdmin`** itself (`lib/middleware/auth.ts`), and every change goes through **`lib/auth/permissions.ts`** and the Models — the panel adds no rules of its own. The header shows **Admin** only to admins (`canUseAdmin`).

| Page | What an admin can do | Rules on the server |
|---|---|---|
| `/admin` (Overview) | The counts — people, admins, graduates, job postings, announcements, applications by status — and the five newest people, job postings, applications and announcements | read-only (`AdminController.overview`) |
| `/admin/users` | A table with **search by name or email** (`?q=`, matched as plain text — `%` and `_` are escaped); **change the role** graduate ↔ admin; **Edit** (the profile form); **Delete** (asks first) | an admin **can't remove their own admin role** ("You can't remove your own admin role.") or **delete themselves** ("You can't delete your own account."), and **the last admin can never be removed** ("The last admin can't be removed.") — checked by `canChangeRole` / `canDeleteUser` and, for the last admin, by the User Model in a transaction that locks the admin rows (✅ tested: two admins deleting each other at the same moment → one succeeds, the other gets 409) |
| `/admin/jobs` | A table with the **owner** (or "No owner") and the **applications count**; **set or change the owner** (any person, or No owner); **Edit**; **Delete** | `canSetJobPostingOwner`, `canEditJobPosting`; an owner who was just deleted → "We couldn't find that person." |
| `/admin/applications` | Every application (applicant, job, status, date); **change the status**; **Remove** | `canChangeApplicationStatus`, `canWithdrawApplication` |
| `/admin/announcements` | **Post** (the announcement form), **Edit**, **Delete** | `canWriteAnnouncements` |

Built from `app/admin/` (the pages and `actions.ts`), `lib/controllers/AdminController.ts`, the views in `lib/views/admin/` (the sub-navigation `AdminNav`, `RoleForm`, `OwnerForm` and the tables) and new read-only Model functions (`searchUsers`, `countUsersByRole`, `getJobPostingsForAdmin`, `countApplicationsByStatus`) plus `setUserRole` and `setJobPostingOwner`. **No API route changed** except the two refusals above (`DELETE /api/users/{id}`: 403 for yourself, 409 for the last admin; applying to your own posting: 403).

### Login, token and logout (implemented)

> ✅ **Implemented (Week 10, task 3).** The token helper is `lib/auth/token.ts` (jose: `signToken`, `verifyToken`), the login cookie `lib/auth/session.ts`, the Model functions `verifyLogin` and `getAccountById` (`lib/models/user.ts`), the API `ApiAuthController` (`/api/login`, `/api/me`), the pages `AuthController`, `app/login/` (`loginAction`, `logoutAction`) and the header's `AccountMenu`. Since task 4 the [auth middleware](#auth-middleware-implemented) uses the same "who holds this card?" function (`accountForToken`).

- **`POST /api/login`** with `{ "email": "…", "password": "…" }` (**JSON only**) answers **200** `{ "token": "<JWT>" }`. Wrapped in `withApiMiddleware` (logger → error handler).
- **A wrong password and an unknown email give the SAME answer:** **401** `{ "error": "invalid email or password" }` (with `WWW-Authenticate: Bearer`) — so the answer never tells which emails exist. A user who has **no password yet** (`password_hash` is `NULL`, e.g. the users from before migration 007) gets the same 401. When the email is unknown or has no password, bcrypt compares against a **fixed dummy hash** of the same cost (12), so the time the answer takes doesn't tell either (✅ measured: about 270 ms either way). A missing (or non-text) `email` or `password` is a **400** in the validation shape `{ "error": "validation failed", "fields": { … } }`; a body that isn't JSON is a **400** `{ "error": "Request body must be JSON" }`. Nothing else gives a 400.
- **The email is trimmed and matched without case** (`lower(email)`, through the unique index from migration 007 — see [the columns](#new-columns-migration-007-implemented) and open question 6). The password is compared as typed (bcrypt) and is never stored, returned or logged.
- **The token is a JWT** — three parts, `header.payload.signature`, signed with **`JWT_SECRET`** (**HS256**, the `jose` library, which works in every Next.js runtime). The **payload holds only `sub`** (the user id, as text — the JWT standard's name for "who") **and `role`**, plus the standard `iat` and `exp` — **no secrets, no email, no name, no password hash**, because anyone holding the token can read the payload (it is only encoded, not encrypted); the signature only stops it being **changed**. The `role` inside is for the client only; the server reads the role from the database (question 43).
- **`JWT_SECRET`** lives **only in `.env`** (never committed). `.env.example` holds a **placeholder**, and `docker-compose.yml` passes the value to the `app` service. If it is **missing, shorter than 32 characters or still the placeholder**, signing and verifying **throw a clear error** ("JWT_SECRET is not set. Add a long random value to .env …") — logged by the error handler, answered as 500 — instead of signing with an empty or known secret.
- **The token expires after 1 day** (`exp` = `iat` + 86 400 s, ✅ decided — question 42). An expired token is answered like a missing one (401). Only `HS256` is accepted, so a token with `"alg": "none"` or signed with another secret is refused (✅ tested).
- **`GET /api/me`** (`Authorization: Bearer <token>`) answers **200** `{ "id": 1, "name": "Ayşe Yılmaz", "role": "graduate" }` with the **role read from the database** (✅ question 43); **401** `{ "error": "login required" }` for **no token, a broken token, an expired token, a token signed with another secret, or a user who was deleted** after the token was made — since task 4 answered by the [auth middleware](#auth-middleware-implemented), which reads `Authorization: Bearer` first and then the login cookie.
- **The cookie (✅ decided, task 3).** After a successful login on `/login`, the token is stored in the cookie **`auth_token`**: **`httpOnly`** (page JavaScript can't read it, so a script injected into a page can't steal it), **`SameSite=Lax`** (not sent with forms posted from other sites, but sent when someone follows a link to the site), **`Secure` in production** (https only; `npm run dev` runs on http://localhost), **`path=/`**, **max age 1 day** (the same as the token). The pages don't send `Authorization` headers: the browser sends the cookie with every page request and Server Action, and the server reads it.
- **After logging in** the page redirects (**303** without JavaScript) to **`?next=`** when it is a **safe path on this site** — it must start with **one** `/` (`/jobs`, `/users/2?x=1`); `https://evil.example`, `//evil.example`, `/\evil.example`, backslashes and control characters go to **`/`** (✅ tested). A failed login shows **"The email or password is not correct."** and keeps the email, never the password.
- **Logging out** is a **POST** — the header's **Log out** button is a form posting the `logoutAction` Server Action, never a link (a link could be followed by a prefetch, or from another site). It deletes the cookie and redirects to **`/`** (a clean URL) with a **one-time message**, "You are logged out.": a short-lived **flash cookie** (`lib/flash.ts`, 60 seconds, holding a message key, never free text) that the page shows **once** and clears at once, so a refresh no longer shows it (it also has a close button). A JWT can't be cancelled before it expires: logging out makes the browser forget it, but a copy of the token kept elsewhere stays valid until `exp` (question 42).
- **The header** reads the cookie on the server (`getCurrentUser` in `lib/auth/session.ts`, once per request): a valid token whose user still exists shows the user's **initials, name and Log out**; otherwise **Log in** and **Create account**. Without a cookie no query is made. Because the layout reads the cookie, every page is rendered on request.
- **`password_hash` is never returned** — not by `GET /api/users`, `GET /api/users/{id}`, `GET /api/me`, the login answer or any page. The Model keeps it out of its normal column list (`COLUMNS`); only one login-only function reads it.
- **Logs:** the existing rule still holds — request bodies, headers and cookies are never logged, so neither the password nor the token ever reaches the terminal or `logs/error.log`.

### Email verification and password reset (implemented)

> ✅ **Implemented (Week 11, task 5)** — "Prove your email": sign up → `sendMail` → inbox → `/verify-email?token=…` → log in. Migration **`009_add_email_verification`**; tokens in `lib/auth/emailTokens.ts` (the one place), SQL in `lib/models/emailToken.ts`, the emails in `lib/controllers/accountEmails.ts` (through the mail service only). Pages and API: [docs/auth.md](docs/auth.md#email-verification-and-password-reset).

- **`users.email_verified_at`** (`timestamptz`, nullable): `NULL` = not verified. Every user that existed before 009 was set to `now()`; the seed and `seed:admin` create verified users, so nobody is locked out. A sign-up starts unverified.
- **`email_tokens`** — one row per emailed link ([table below](#email_tokens-implemented-migration-009)). The token is **32 random bytes** (base64url), exists **only in the link**, and only its **SHA-256 hash** is stored (a copy of the table can't verify or reset anyone; SHA-256 rather than bcrypt because the token is long and random, and a lookup by hash must be exact).
- **Lifetimes:** verify **24 hours**, reset **1 hour**. **One use** (`used_at`). A new token of the same purpose **deletes** the user's older unused ones (an old link then says "not valid"; a used one says "already used").
- **Checking and using** a token happens in **one transaction** with `SELECT … FOR UPDATE`, so two clicks can't both use it. Verify sets `email_verified_at` (the first date is kept). Reset stores the new bcrypt hash, uses the token, deletes the user's other unused reset tokens and marks the email verified (the link proves the person reads that inbox).
- **Login:** an unverified email can't log in — checked **only after the password matched** (`verifyLogin` returns `emailVerified`), so the answer tells nothing to someone without the password: page "Please verify your email first." + **Send the link again**; API **403** `{ "error": "email not verified" }`.
- **When the mail server is down:** the sign-up is **still saved**; `/register/done` says "We saved your account, but we couldn't send the link." with **Send the link again**; `POST /api/register` answers **201** with `emailSent: false`.
- **Forgot password** always answers "If an account exists for this email, we sent a link." — the same for every email. **Resend** answers the same for unknown and verified emails; it says "We couldn't send the link…" only when an unverified account exists and the mail server failed.
- **Limits:** resend and forgot at most **3 per email per 15 minutes** (in memory, `lib/auth/rateLimit.ts`; it resets on restart and each app instance counts on its own) → a friendly message / API **429**.
- **Never returned or logged:** a token, a password, or (in our own log lines) a full email address.

### Profile photos (implemented)

> ✅ **Implemented (Week 11, the image service)** — "photo in, address out". Migration **`010_add_user_photos`**; the service `lib/services/imageService.ts` (the only code that talks to Cloudinary, [docs/services.md](docs/services.md#profile-photos-cloudinary-implemented-week-11)); the steps in `lib/controllers/photos.ts`; the file rules in the User Model (`checkPhoto`, `setPhoto`, `clearPhoto`).

- **`users.photo_url`** (the photo's `https://res.cloudinary.com/…` address, returned as `photoUrl`) and **`users.photo_public_id`** (Cloudinary's name for it, needed to remove it; **never returned**). Both set together, both cleared together (`CHECK`). `NULL` = no photo → the avatar shows the initials.
- **The file** (checked on the server, never trusting the browser): only **JPEG, PNG or WebP**, told by the file's **real first bytes** (not its name or the type the browser sends); at most **2 MB**; not empty. Anything else: "Please choose a JPEG, PNG or WebP image up to 2 MB."
- **Who:** the user themself or an admin (`canChangePhoto`); anyone else **403**.
- **Replace:** a new photo is uploaded, then saved (one transaction, the row locked), and **only then** the old one is removed from Cloudinary. If saving fails, the old photo stays. Remove photo clears both columns, then removes the file. Deleting a user removes their photo too.
- **Stored at Cloudinary** in the folder `iu-alumni/avatars`, cut to a **400×400** square around the face while uploading (so only the small square is kept).

### Auth middleware (implemented)

> ✅ **Implemented (Week 10, task 4)** in **`lib/middleware/auth.ts`** — the bouncer: it checks the card **before** the route. Written once, and used by every API route through the lines in `lib/middleware/index.ts`, and — with the same functions — by the pages and Server Actions.

**Where:** in the line in `lib/middleware/index.ts` (built with `chain`), **before** the 404 guard and the planned validation:

**logger → error handler → auth (`withAuth`, `requireRole`) → 404 guard → validation (planned) → controller → model**

- It comes **after** the error handler, so an unexpected error inside it (e.g. the database is down while loading the user) still answers 503 / 500.
- It comes **before** the 404 guard, so a guest asking for `/api/users/99999` gets **401**, not a 404 that would tell them whether user 99999 exists (✅ tested), and a graduate deleting `/api/users/99999` gets **403**. It also comes **before** validation: `POST /api/jobs` with an empty body from a guest is a **401**, not a 400 (✅ tested).
- Each route file says who may call it, as the second argument of its line: `withApiMiddleware(handler, LOGGED_IN)`, `withExistingResource("user", only("admin"))(handler)`; left out = `PUBLIC`.

**What it does:**

1. **`withAuth`** reads the **"card"** — the token from `Authorization: Bearer` (API clients), else from the login cookie `auth_token` (the browser) — and checks its **signature** (HS256 only) and **`exp`**. Then it loads the user by the token's `sub` (one primary-key query), so a **deleted** user's token stops working at once, and the **role from the database** is used (✅ question 43). It hands the account (or `null` for a guest) to the controller through `requestUser(request)` (`lib/auth/requestUser.ts`; a route the middleware didn't wrap gives `null`, never a user).
2. **Answers 401** `{ "error": "login required" }` when the route needs a login and there is **no card, a bad card, an expired card or a deleted user**. **Changed from the first design:** on a **public** route a card that isn't valid simply means **a guest** (the first design said 401 on every route) — so an old token left in Postman or an expired cookie can't stop anyone from reading job postings or logging in again.
3. **`requireRole(...roles)`** answers **403** `{ "error": "not allowed" }` when the card is **valid** but the **role** may not do this at all (e.g. a graduate deleting a user — the "no" cells of the table).
4. Otherwise the request goes on. The **"own" / "self" checks need the row** (who owns this posting? whose application is this?), so they happen **in the controllers**, after the 404 guard, through the same `lib/auth/permissions.ts`, and also answer **403** `"not allowed"`.

**Pages and Server Actions** can't answer a JSON 401 / 403, so the same file gives them **`requireLogin(path)`** (a guest → `redirect("/login?next=<path>")`) and **`allowOnly(allowed)`** (no → `forbidden()`, the 403 page). This needs `experimental.authInterrupts` in `next.config.ts` (an experimental Next.js 16 option).

**401 = I don't know who you are. 403 = I know who you are, and the answer is no.** Both bodies are fixed sentences (`loginRequired()` in `lib/http/unauthorized.ts`, `notAllowed()` in `lib/http/forbidden.ts`) — they never say which rule was broken or what exists. Both are in the [error shapes](#error-shapes-of-the-json-api).

### Job posting ownership (implemented)

> **Decided by the professor: a job posting has an owner.** ✅ **Implemented (Week 10, task 4)** by migration **`008_add_job_postings_created_by`**. This **reverses part of migration 004's design** (which removed `job_postings.user_id` — "no owner") **with a new migration**: migrations 003 and 004 are **not edited**. Applications stay as they are: users ↔ job postings **many-to-many through `applications`**.

- **The column:** `job_postings.created_by` — `bigint`, **nullable**, `REFERENCES users(id) ON DELETE SET NULL`, with an index ([owner column](#owner-column-migration-008-implemented)).
- **When the owner is deleted: `ON DELETE SET NULL`.** The posting **stays**, with no owner, and the posting page shows **"No owner"** (✅ tested). So deleting a user **never deletes their postings or the applications other people made to them** (`CASCADE` would have). The postings stay editable by an admin.
- **Existing postings** got **`created_by = NULL`** when migration 008 ran — **owned by no one, so only an admin may edit or delete them** (✅ the 10 postings in the Docker database). The **seed** gives each seeded posting a seeded user as its owner (when users and postings are seeded together). A `NULL` owner means either "posted before owners existed" or "the owner was deleted"; the page shows **"No owner"** for both (open question 41).
- **The owner always comes from the logged-in user (the token), never from the body** — afterwards **only an admin can set or change it**, in the [admin panel](#admin-panel-implemented) (`setJobPostingOwner`; ✅ task 5). A `createdBy`, `created_by` or `userId` in the body of `POST /api/jobs` or `PATCH /api/jobs/{id}` is **ignored** (✅ tested), and the owner doesn't change through edits (`createJobPosting(data, ownerId)` takes it as its own argument; `updateJobPosting` never sets it).
- **`POST /api/users/{id}/jobs`** is **re-added** (it was removed with migration 004): it creates a posting owned by user `{id}`. It answers **403** `"not allowed"` when `{id}` is **not the logged-in user**, unless the logged-in user is an **admin** (who may post for any existing user). `POST /api/jobs` stays and makes the logged-in user the owner.
- **Editing and deleting:** a **graduate** may edit or delete **only their own** postings (`created_by` = their id); an **admin** may edit or delete **any** posting, including ownerless ones. Anyone else gets **403** (API) or the 403 page / "You don't have permission to do that." (pages).
- **The JSON** has `createdBy` (the owner's id, left out when `NULL`, like other empty values); the posting page shows **"Posted by <name>"** or **"No owner"**.

### What changed for the parts that existed before

Each point was a difference between the Week 10 plan and the app before it; all are ✅ done unless marked:

1. ✅ **Migration 007:** login needs a unique email — `users.email` has a unique index on `lower(email)`, and sign-up **requires** an email and a password. (`email` stays optional for `POST /api/users` and the "Add a graduate" form.)
2. ✅ **The first admin:** the seed refuses production, so the first admin has its own command, `npm run seed:admin`, which also runs in production (task 5, question 39).
3. ✅ **"See users: guest no"** — `/users`, `/users/{id}` and `GET /api/users…` need a login now, and the homepage leaves out "Recently joined", "Meet our community" and "People by department" for guests (the counts stay; question 44). `/jobs` gets its application counts as numbers only (`countsByJobPosting`), without names.
4. ✅ **"Apply: self, admin no"** — the old "Add application" form on `/jobs/{id}` (choose any user) is gone: a graduate gets an **Apply for this job** button, an admin the Applicants panel; `POST /api/jobs/{id}/applications` ignores `userId` and `status` (question 45).
5. ✅ **`POST /api/users/{id}/jobs`** is back.
6. ✅ **Ownership reverses migration 004's "no owner"** — by migration 008.
7. ✅ **Migration 007:** a `role` (or `password`) sent to `POST /api/users` is no longer stored in `extra`.
8. ✅ **`PUT /api/users/{id}`** replaces the profile fields only; it never touches `role` or `password_hash` (they aren't in its SQL).
9. ✅ **Page Server Actions** (`app/**/actions.ts`) check too: `requireLogin` first, then the page controller asks the permission function before it calls the Model.

---

## 🔗 Relationships

Users and job postings are connected in **two relationships**: **many-to-many, through the `applications` join table** (a user applies to postings — the professor's whiteboard design), and ✅ **one-to-many as owner** (`job_postings.created_by`, migration 008, decided by the professor in Week 10: a user posts many job postings; a posting has 0 or 1 owner).

| Relationship | Kind | Stored in | Status |
|---|---|---|---|
| A user **applies to** job postings | many-to-many | the `applications` join table (`user_id`, `job_posting_id`) | ✅ **Implemented** (migration `005_create_applications`, `lib/models/application.ts`, `ApiApplicationController`) |
| A user **owns** (posted) job postings | one-to-many (a posting has **0 or 1** owner; a user owns 0 or more postings) | `job_postings.created_by` → `users.id`, `ON DELETE SET NULL` | ✅ **Implemented** (migration `008_add_job_postings_created_by`, the JobPosting Model and controllers, see [Job posting ownership](#job-posting-ownership-implemented)) |

> **Status:** migration `003_create_job_postings` gave `job_postings` an owner column (`user_id` → `users.id`, one-to-many). That owner relationship is **not part of the design any more**: the column was **removed by migration `004_drop_job_postings_user_id`**, and the code that used it (the nested route `/api/users/{id}/jobs` and the owner functions in the Models) was **removed too** (✅ implemented). Since migration `005_create_applications`, users and job postings are linked in the database **only** through `applications`; the Application Model (`lib/models/application.ts`) reads and writes it, and its JSON API routes (`ApiApplicationController`) and the pages (`/jobs/{id}`, `/users/{id}`, `/applications`) use it (✅ implemented).
>
> ✅ **Implemented (Week 10, task 4):** the professor decided that a job posting **has an owner** after all. This reverses part of migration 004's design **with a new migration** (`008_add_job_postings_created_by`), not by editing 003 or 004, and differs from migration 003's owner in two ways: the column is **nullable** and the delete rule is **`ON DELETE SET NULL`** (003 had `NOT NULL` and `CASCADE`), so deleting a user keeps their postings and the applications to them. Applications stay the many-to-many link.

### User and Announcement (implemented)

**There is no relationship between User and Announcement.** `Announcement.author` is a **free text field**: it is not an id, it is not checked against the users, and deleting or renaming a user has no effect on any announcement. Two announcements by the same person can spell the author differently.

This was a **design decision** for the database; **Option A was chosen** (see the decisions below):

- **Option A — keep `author` as text.** Simple and matches the current API and forms. Works for authors who aren't users (e.g. "Alumni Office"), but there is no way to list "all announcements by user X" reliably.
- **Option B — make it a reference to a User** (`author_id` → `users.id`). Gives a real link and consistent names, but every author must then be a user, the forms and API would need to send a user id instead of a name, and we must decide what happens to announcements when their author is deleted.

See [Decisions and open questions](#-decisions-and-open-questions).

### Users ↔ Job postings: many-to-many through applications

> ✅ **Table implemented** by migration `005_create_applications`, and its **Model and rules** in `lib/models/application.ts` ([rules](#application--rules)), and its **JSON API** (`ApiApplicationController`, [routes](#-api-job-postings-and-applications)). The owner column `job_postings.user_id` is gone (migration 004), so **today** `applications` is the **only** link between users and job postings (a planned owner column, `created_by`, comes with migration 008 — see [ownership](#job-posting-ownership-implemented)) (see [🔧 Changes needed in the code](#-changes-needed-in-the-code)).

**A user applies to job postings:** this is a **many-to-many** relationship — **one user can apply to many job postings, and one job posting can have many applicants.** A foreign key column can only hold one value, so neither table can store this on its own — `users` would need a list of posting ids, and `job_postings` a list of user ids. The usual solution is a **join table**, `applications`, with **one row per application**:

- `applications.user_id` is a **foreign key** to `users.id` — the applicant.
- `applications.job_posting_id` is a **foreign key** to `job_postings.id` — the posting applied to.
- So the many-to-many relationship becomes **two one-to-many relationships**: a user has many applications, a job posting has many applications, and each application belongs to exactly one user and one posting.
- A join table can also hold facts about the relationship itself — here the application's **`status`** (`pending`, `accepted` or `rejected`) and its timestamps.
- `UNIQUE (user_id, job_posting_id)` makes sure a user can apply to the same posting **only once**.

**A user's "jobs".** Because there is no owner today, a user's **jobs** are **the job postings linked to that user through `applications`** — the postings they applied to. In the Models (without an ORM) this will be a plain SQL join, `applications JOIN job_postings … WHERE applications.user_id = $1`, and `GET /api/users/{id}` will be able to include them, like `User.find(1, { include: "jobs" })` — see the [include decision](#decision-how-get-apiusersid-includes-a-users-jobs).

What happens to applications when a user or a posting is deleted is the [Decision: delete rules for applications](#decision-what-happens-to-applications-when-a-user-or-a-job-posting-is-deleted).

> **Note (owners implemented in Week 10):** with owners, "jobs" could mean two things — the postings a user **applied to** (through `applications`) and the postings a user **posted** (`created_by`). The planned include `?include=jobs` (not implemented yet) keeps the first meaning; the postings a user owns would need their own name (e.g. `?include=postedJobs`) — see open question 28. (`GET /api/me/applications` and `GET /api/me/jobs` already give both, for your own account.)

---

## 📊 ER diagram

### Before the database (in-memory, history)

How the data looked when it was kept in memory: two separate entities with **no relationship**. `author` is plain text.

```mermaid
erDiagram
    USER {
        number id PK "auto-increment, set by the Model"
        string name "required"
        string email "optional"
        string age "optional, stored as text"
        string department "optional"
        string any_other_field "optional, dynamic fields"
    }
    ANNOUNCEMENT {
        number id PK "auto-increment, set by the Model"
        string title "required"
        string content "required"
        string author "optional, free text - not linked to USER"
        string createdAt "ISO date, set on create"
        string updatedAt "ISO date, refreshed on every change"
    }
```

### PostgreSQL (implemented — what the app uses now)

These tables are created by `migrations/` and used by the Models. The dashed relationship and `author_id` are the only parts **not** implemented: they would only exist if **Option B** is chosen later.

```mermaid
erDiagram
    USERS {
        bigint id PK "identity, never reused"
        text name "NOT NULL"
        text email "nullable"
        integer age "nullable, CHECK age >= 0"
        text department "nullable"
        jsonb extra "NOT NULL default empty - dynamic fields"
        timestamptz created_at "NOT NULL, default now()"
        timestamptz updated_at "NOT NULL, default now()"
        text role "007 - NOT NULL, default graduate, CHECK graduate admin"
        text password_hash "007 - nullable, bcrypt hash, never returned"
        integer graduation_year "007 - nullable, CHECK 1950 to next year"
    }
    ANNOUNCEMENTS {
        bigint id PK "identity, never reused"
        text title "NOT NULL"
        text content "NOT NULL"
        text author "nullable - Option A, free text"
        bigint author_id FK "NOT implemented - Option B only"
        timestamptz created_at "NOT NULL, default now()"
        timestamptz updated_at "NOT NULL, default now()"
    }
    USERS |o..o{ ANNOUNCEMENTS : "writes (NOT implemented, Option B only)"
```

### Users, job postings and applications (implemented)

**One relationship between users and job postings: many-to-many through `APPLICATIONS`.** All three tables and both relationship lines are **implemented** in the database (`APPLICATIONS` by migration `005_create_applications`) and **used by the app**: the Application Model, its JSON API routes (`ApiApplicationController`: `/api/jobs/{id}/applications`, `/api/users/{id}/applications`, `/api/applications`, `/api/applications/{id}`) and the pages (`/jobs/{id}`, `/users/{id}`, `/applications`). The old `job_postings.user_id` owner column was removed by migration 004 (✅ implemented); the **new owner line** (`created_by`, migration 008, ✅ implemented) is drawn in the [next diagram](#users-roles-and-job-posting-owners-implemented), so this one shows only the many-to-many. (`USERS` is shortened to its key and name; its full columns are in the diagram above.)

```mermaid
erDiagram
    USERS {
        bigint id PK "implemented"
        text name "NOT NULL - implemented"
    }
    JOB_POSTINGS {
        bigint id PK "identity - implemented"
        text title "NOT NULL - implemented; PLANNED CHECK 3-120 chars"
        text company "nullable - implemented; PLANNED NOT NULL, CHECK 1-120 chars"
        text city "PLANNED (006) - nullable, CHECK 1-80 chars"
        text description "PLANNED (006) - nullable, CHECK 10-2000 chars"
        text employment_type "PLANNED (006) - NOT NULL, default full-time, CHECK"
        text status "PLANNED (006) - NOT NULL, default open, CHECK open closed"
        date deadline "PLANNED (006) - nullable"
        timestamptz created_at "NOT NULL, default now() - implemented"
        timestamptz updated_at "NOT NULL, default now() - implemented"
    }
    APPLICATIONS {
        bigint id PK "identity, never reused"
        bigint user_id FK "NOT NULL, the applicant, indexed"
        bigint job_posting_id FK "NOT NULL, indexed"
        text status "NOT NULL, default pending, CHECK pending accepted rejected"
        timestamptz created_at "NOT NULL, default now()"
        timestamptz updated_at "NOT NULL, default now()"
    }
    USERS ||--o{ APPLICATIONS : "applies to - ON DELETE CASCADE"
    JOB_POSTINGS ||--o{ APPLICATIONS : "is applied to - ON DELETE CASCADE"
```

The two lines into `APPLICATIONS` together form the **many-to-many** relationship: a user has many applications, a job posting has many applications, and each application joins exactly one user and one posting. Both delete rules are `ON DELETE CASCADE` ([decided](#decision-what-happens-to-applications-when-a-user-or-a-job-posting-is-deleted)).

`UNIQUE (user_id, job_posting_id)` (one application per user and posting) can't be drawn in Mermaid; it's in the [table](#-applications--implemented-migration-005) below.

**Planned columns.** Mermaid can't draw a dashed column, so the attributes marked **`PLANNED (006)`** in `JOB_POSTINGS` are **not implemented yet** (like `author_id` "NOT implemented" in the diagram above); they come with migration `006` — see the [planned columns](#-job_postings--implemented-planned-change-new-columns-and-rules). The relationship lines don't change with migration 006.

### Users, roles and job posting owners (implemented)

> ✅ **Implemented (Week 10).** The `USERS` columns marked **`implemented (007)`** come from migration 007, and the owner `created_by` with its line from migration **008** (task 4). The two lines into `APPLICATIONS` are the many-to-many and don't change. (`JOB_POSTINGS` is shortened; its planned migration-006 columns are in the diagram above.)

```mermaid
erDiagram
    USERS {
        bigint id PK "identity - implemented"
        text name "NOT NULL - implemented"
        text email "nullable - unique on lower(email) - implemented (007)"
        text role "implemented (007) - NOT NULL, default graduate, CHECK graduate admin"
        text password_hash "implemented (007) - nullable, salted hash, never returned"
        integer graduation_year "implemented (007) - nullable, CHECK 1950 to next year"
    }
    JOB_POSTINGS {
        bigint id PK "identity - implemented"
        text title "NOT NULL - implemented"
        bigint created_by FK "implemented (008) - nullable, the owner, ON DELETE SET NULL, indexed"
    }
    APPLICATIONS {
        bigint id PK "identity - implemented"
        bigint user_id FK "NOT NULL, the applicant - implemented"
        bigint job_posting_id FK "NOT NULL - implemented"
        text status "NOT NULL, default pending - implemented"
    }
    USERS |o--o{ JOB_POSTINGS : "owns - ON DELETE SET NULL (008)"
    USERS ||--o{ APPLICATIONS : "applies to - ON DELETE CASCADE"
    JOB_POSTINGS ||--o{ APPLICATIONS : "is applied to - ON DELETE CASCADE"
```

**Two relationships between users and job postings since migration 008:** **one-to-many as owner** (the line `owns`: a posting has **zero or one** owner — zero when it was posted before owners existed or its owner was deleted; a user owns zero or more postings) and, unchanged, **many-to-many through `APPLICATIONS`**. The owner line is `|o` on the `USERS` side because `created_by` is nullable. Roles are **not** a table: a role is one `text` column on `USERS`, and a **guest** is not stored at all.

---

## 🐘 Database design (PostgreSQL) — implemented

> **Status: implemented.** These tables are **created by the plain SQL migrations in `migrations/`** (`001_create_users`, `002_create_announcements`, then `003`–`005` for job postings and applications, and `007_add_user_roles_and_passwords` for the users' role, password and graduation year — `006` is reserved for the planned job posting details), which run automatically with `docker compose up` (see [🧱 Migrations](docs/database.md#-migrations)), and **the app uses them**: the Models in `lib/models/` read and write them with plain, parameterized SQL through `lib/db.ts` (the `pg` driver — **no ORM**, confirmed by the professor). The PostgreSQL service is the `db` service in `docker-compose.yml` (`postgres:17-alpine`, with the `pgdata` volume).
>
> The choices made along the way are listed in [Decisions and open questions](#-decisions-and-open-questions). Any change to these tables is made with a new migration.
>
> **`users` and `announcements` are implemented and used by the app. [`job_postings`](#-job_postings--implemented-planned-change-new-columns-and-rules) is created by migration `003_create_job_postings` and used by the job postings JSON API and the `/jobs` pages; its old owner column was removed by migration 004, and an optional owner (`created_by`) came back with migration 008. [`applications`](#-applications--implemented-migration-005) is created by migration `005_create_applications` and used by the Application Model, its JSON API routes (`ApiApplicationController`) and the pages (`/jobs/{id}`, `/users/{id}`, `/applications`).**

### `users`

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `id` | `bigint` | `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY` | Auto-increment, never reused — and, unlike the old in-memory counter, it keeps counting across restarts. Returned as a JS `number` |
| `name` | `text` | `NOT NULL`, `CHECK (btrim(name) <> '')` | Same rule as `UserController.validateName` |
| `email` | `text` | nullable; **unique in any letter case** (index `users_email_lower_key` on `lower(email)`, migration 007) | Empty (`""`) and `NULL` emails don't count. No format constraint in the database; sign-up checks the format (open question 6) |
| `age` | `integer` | nullable, `CHECK (age >= 0)` | The controllers check it's a whole number before saving; returned as a JS `number` |
| `department` | `text` | nullable | Used by the users list page |
| `extra` | `jsonb` | `NOT NULL`, `DEFAULT '{}'::jsonb` | Every other dynamic field, e.g. `{"city": "Istanbul"}` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set by the database; not returned by the API (users kept their old shape) |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set to `now()` by the Model's `UPDATE` queries; not returned by the API |
| `role` | `text` | `NOT NULL`, `DEFAULT 'graduate'`, `CHECK (role IN ('graduate', 'admin'))` | Migration 007. Not returned yet (open question 49) |
| `password_hash` | `text` | nullable | Migration 007. A bcrypt hash; `NULL` = no password yet. **Never returned** |
| `graduation_year` | `integer` | nullable, `CHECK (graduation_year BETWEEN 1950 AND extract(year FROM now()) + 1)` | Migration 007. Returned as `graduationYear` |

**How to handle the dynamic User fields.** The API accepts any field, so the database needs a way to store fields it doesn't know in advance. The options that were considered:

1. **Only fixed columns** — every allowed field becomes a column. Clear and strictly typed, but any field not on the list would be rejected or lost, which changes how `POST /api/users` behaves today.
2. **Only a flexible `jsonb` column** — store the whole user except `id` in one JSON column. Keeps today's behaviour exactly, but the database can't enforce `name NOT NULL`, types or uniqueness, and queries are harder.
3. **Fixed columns + one `jsonb` column** — columns for the fields the code already knows (`name`, `email`, `age`, `department`), and an `extra` `jsonb` column for everything else.

**Chosen and implemented: option 3.** It keeps the API working (unknown fields still go somewhere instead of being dropped), while the fields the pages actually use get real types and constraints that PostgreSQL can enforce and index. A field that becomes important later can be moved from `extra` to its own column.

#### New columns (migration 007, implemented)

> ✅ **Implemented (Week 10, task 2):** migration **`007_add_user_roles_and_passwords`** (`.up.sql` and `.down.sql`). Migrations 001–005 were **not edited**. **Why 007 and not 006:** `006` stays reserved for the [job posting details](#planned-columns-migration-006). Leaving the gap is safe with `scripts/migrate.mjs`: it records migrations **by name** in `schema_migrations` and applies **every** file that isn't recorded yet, in name order — so when `006` is written later, `up` still applies it (after 007 on a database that already has 007). The two touch different tables, so their order doesn't matter. (`migrate:down` rolls back the **highest name** first, i.e. 007 before 006.) See [🔐 Users, roles and permissions](#-users-roles-and-permissions) for the rules.

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `role` | `text` | `NOT NULL`, `DEFAULT 'graduate'`, `CHECK (role IN ('graduate', 'admin'))` (named `users_role_check`) | **Every existing user becomes a `graduate`** through the default. `guest` is **not** a value: a guest is not stored. `text` + `CHECK`, like the other lists, so a role can be added later by a migration. Never read from a request body |
| `password_hash` | `text` | nullable | **A salted hash** of the password (**bcrypt** through `bcryptjs`, cost 12 — the salt is stored inside the hash, which starts with `$2`), **never the plain password**. `NULL` = **no password yet**: that user **can't log in** (login answers the same 401). **Never returned** by any route — not `GET /api/users`, `GET /api/users/{id}` or `GET /api/me` |
| `graduation_year` | `integer` | nullable, `CHECK (graduation_year BETWEEN 1950 AND extract(year FROM now())::integer + 1)` (named `users_graduation_year_check`) | **Added in task 2** (not in the first plan): the year someone graduated, which also starts to answer open question 38. The upper limit grows with time, so a stored year never becomes invalid. The Model checks the same range first (in Istanbul time), with a clear message |
| `email` (existing) | `text` | **new:** a partial unique index on `lower(email)` (`users_email_lower_key`), `WHERE btrim(email) <> ''` | Login will find a user by email, so two users can't share one, in any letter case. `NULL` emails stay allowed for old users, and **empty** emails (`""`, stored by the edit form when the field is cleared) don't count either. **Sign-up requires an email** (Model rule). Before the index is created, the migration **stops with the list of ids** if two users already share an email |

**Also in migration 007:** the keys `role`, `password` and `password_hash` are removed from `extra` (`extra - 'role' - 'password' - 'password_hash'`) — the API used to store them there as dynamic fields, and they must not look like real values. Its **`down` file** drops the index and the three columns (the roles, hashes and years are gone after that; the removed `extra` keys are not put back). ✅ Verified on the Docker database: the 11 existing users were kept (all became `graduate`, with no password), and `down` then `up` worked.

**Existing users get no password** until they set one:

- **Seed users** — ✅ the seed gives every seeded user the same **known development password**, read from **`SEED_USER_PASSWORD`** in `.env` (each user gets their own salted hash). `.env.example` holds only a **placeholder**, never a real password, and the seed stores only the hash. Without `SEED_USER_PASSWORD` the users are seeded with no password.
- **The first admin** — ✅ `npm run seed:admin` ([Roles](#roles)), from `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`.
- **Any other existing user** has `password_hash = NULL` and can't log in until a password is set. **Still open (question 40):** how they get one — the recommendation is an admin "set password" action. (`npm run seed:admin` can set the password of the admin's own account; changing your password on `/me` needs the current one, so it doesn't help these users.)

**Password rules** (✅ implemented in the Model, [sign-up rules](#user-sign-up--rules-implemented)): required at sign-up; at least **8** characters with a letter and a number, at most **72 bytes** (bcrypt only reads the first 72 bytes); stored only as a hash.

### `email_tokens` (implemented, migration 009)

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `id` | `bigint` | `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY` | |
| `user_id` | `bigint` | `NOT NULL`, → `users.id` `ON DELETE CASCADE`; index `email_tokens_user_id_idx` | Deleting a user deletes their tokens |
| `purpose` | `text` | `NOT NULL`, `CHECK (purpose IN ('verify_email', 'reset_password'))` | |
| `token_hash` | `text` | `NOT NULL`, `UNIQUE`, `CHECK` 64 lowercase hex characters | SHA-256 of the token; **the token itself is never stored** |
| `expires_at` | `timestamptz` | `NOT NULL` | `created_at` + 24 h (verify) or 1 h (reset) |
| `used_at` | `timestamptz` | nullable | Set when the link is used (one use) |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | |

**Also on `users` (migration 009):** `email_verified_at` (`timestamptz`, nullable; `NULL` = not verified yet).

**Also on `users` (migration 010, [profile photos](#profile-photos-implemented)):** `photo_url` (`text`, nullable, `CHECK` starts with `https://`; returned as `photoUrl`) and `photo_public_id` (`text`, nullable; **never returned**); `CHECK` (`users_photo_both_or_neither_check`) both set or both `NULL`.

### `announcements`

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `id` | `bigint` | `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY` | Auto-increment, never reused, keeps counting across restarts. Returned as a JS `number` |
| `title` | `text` | `NOT NULL`, `CHECK (btrim(title) <> '')` | Same rule as `validateAnnouncement` |
| `content` | `text` | `NOT NULL`, `CHECK (btrim(content) <> '')` | Same rule as `validateAnnouncement` |
| `author` | `text` | nullable | **Option A** (free text) — implemented |
| `author_id` | `bigint` | nullable, `REFERENCES users(id)` | **Option B only — not created** by the migrations (Option A was used); what happens on user delete (`ON DELETE SET NULL` or `RESTRICT`) would need deciding if Option B is chosen later |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Returned as the ISO string `createdAt` |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set to `now()` by every replace / update query; returned as `updatedAt` |

An index on `announcements (created_at DESC)` supports the "newest first" list (`announcements_created_at_idx`), which `getAllAnnouncements()` uses.

### 💼 `job_postings` — implemented, planned change: new columns and rules

> **Status:** the table is **created by migration `003_create_job_postings`**. Migration 003 also gave it a `user_id` owner column (`bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE`, with the index `job_postings_user_id_idx`).
>
> ✅ **Column removal implemented:** following the whiteboard design, job postings have **no owner**. The **new migration `004_drop_job_postings_user_id`** (migration 003 was not edited) drops the foreign key `job_postings_user_id_fkey`, the index `job_postings_user_id_idx` and the `user_id` column. **The table below is the real table now.** Its `down` file adds `user_id` back only as **nullable and empty** — the old owners can't be restored.
>
> ✅ **Code updated:** the Model (`lib/models/jobPosting.ts`), `ApiJobPostingController` and the routes `/api/jobs`, `/api/jobs/{id}` work **without an owner** (verified against the Docker database after migration 004). Users and postings are linked only through [`applications`](#-applications--implemented-migration-005) (✅ table created by migration 005).
>
> **Planned change — not implemented yet (Week 7 design):** new columns and stricter rules, added by a new migration `006` (see [Planned columns](#planned-columns-migration-006) below and the [Job posting rules (planned)](#job-posting-rules-planned)).

#### Current columns (implemented)

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `id` | `bigint` | `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY` | Auto-increment, never reused, like the other tables |
| `title` | `text` | `NOT NULL`, `CHECK (btrim(title) <> '')` | The job title, e.g. "Junior Data Analyst". Required and not blank — the same rule style as `announcements.title`. The Model also trims it and limits it to 200 characters |
| `company` | `text` | nullable | The hiring company, e.g. "Trendyol". Optional; the Model trims it, limits it to 200 characters, and stores an empty company as `NULL` |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set by the database when the posting is created |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set to `now()` by every replace / update query in the Model (no trigger), like the other tables |

The job postings API is described, with what changes, in the [API](#-api-job-postings-and-applications).

**No extra index.** The old `job_postings_user_id_idx` was dropped with the `user_id` column (migration 004). Lookups between users and postings will go through the `applications` indexes instead.

#### Planned columns (migration 006)

> **Planned — not implemented yet.** The full set of columns after the planned migration `006_add_job_posting_details` (name to be confirmed when it is written). Migrations 001–005 are **not edited**. "Rule" is what the Model checks (after trimming — [rule 1](#job-posting-rules-planned)); "Database" is what PostgreSQL will enforce.

| Column | SQL type | Required? | Default | Rule (Model) | Database (planned) |
|---|---|---|---|---|---|
| `id` | `bigint` | Set by the database | identity | Unchanged | Unchanged (`PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY`) |
| `title` | `text` | **Required** | — | **3 to 120** characters (today 1–200) | `NOT NULL` (as today), new `CHECK (char_length(btrim(title)) BETWEEN 3 AND 120)` |
| `company` | `text` | **Required** — **a change**, optional today | — | **1 to 120** characters (today optional, ≤ 200) | new `NOT NULL`, new `CHECK (char_length(btrim(company)) BETWEEN 1 AND 120)` |
| `city` | `text` | Optional | `NULL` | at most **80** characters; empty → `NULL` | `CHECK (city IS NULL OR char_length(btrim(city)) BETWEEN 1 AND 80)` |
| `description` | `text` | Optional | `NULL` | **10 to 2000** characters when given; empty → `NULL` | `CHECK (description IS NULL OR char_length(btrim(description)) BETWEEN 10 AND 2000)` |
| `employment_type` | `text` | Required (has a default) | `'full-time'` | one of `full-time`, `part-time`, `internship`, `contract` | `NOT NULL DEFAULT 'full-time'`, `CHECK (employment_type IN ('full-time', 'part-time', 'internship', 'contract'))` |
| `status` | `text` | Required (has a default) | `'open'` | one of `open`, `closed` | `NOT NULL DEFAULT 'open'`, `CHECK (status IN ('open', 'closed'))` |
| `deadline` | `date` | Optional | `NULL` | a valid `YYYY-MM-DD` date, **not in the past**; checked only when set or changed | nullable `date` (the type rejects impossible dates); "not in the past" is **Model only** ([rule 7](#job-posting-rules-planned)) |
| `created_at` | `timestamptz` | Set by the database | `now()` | Unchanged | Unchanged |
| `updated_at` | `timestamptz` | Set by the database | `now()` | Unchanged, refreshed by every update | Unchanged |

Like `applications.status`, the lists use `text` + `CHECK` rather than an `ENUM`, so a value can be added later with another migration. The two `status` columns are different things: `job_postings.status` (`open` / `closed`) says whether a posting takes applications; `applications.status` (`pending` / `accepted` / `rejected`) says where one application stands.

**What migration 006 does, in order** (one transaction, like every migration):

1. **Add the new columns** — `city`, `description` and `deadline` nullable; `employment_type` and `status` `NOT NULL` with their defaults, so **every existing row gets `full-time` and `open`**.
2. **Fix existing rows that would break the new rules**, before any constraint is added:
   - `company` that is `NULL`, empty or only spaces → the placeholder **`'Unknown company'`** (chosen here; open question 30). It is a real value, so it passes the new rules, and it is easy to find and correct later (`WHERE company = 'Unknown company'`).
   - surrounding spaces are trimmed (`title = btrim(title)`, `company = btrim(company)`), as the Model already does today.
   - `title` or `company` **longer than 120** characters (the Model allowed up to 200) → cut to 120 characters. `title` **shorter than 3** characters (the Model allowed 1) → the migration **stops with a clear error listing those ids**, instead of inventing a title; they are fixed by hand and the migration is run again (open question 31).
3. **Add `NOT NULL` on `company`**, then the **`CHECK` constraints** above, each with a clear name (e.g. `job_postings_title_length_check`), so the Model or the shared error helper can tell them apart.

Its **`down` file** drops the five new columns (their `CHECK` constraints go with them), the new `CHECK` constraints on `title` and `company`, and `NOT NULL` on `company`. The placeholder companies and the cut titles are **not** turned back — the old values are gone, like migration 004's owners.

**Existing rows and the seed stay valid.** Checked against the Docker database (read-only, before this design): its 10 job postings all have a company, titles of 13–30 characters and companies well under 120, so step 2 changes nothing there. The seeded titles and companies (`jobPostingFactory.mjs`) already fit the new limits; the factory will get the new fields so seeded postings fill **every required field** (see the [planned changes](#planned-job-posting-fields-and-rules)).

#### Owner column (migration 008, implemented)

> ✅ **Implemented (Week 10, task 4, decided by the professor):** migration **`008_add_job_postings_created_by`** (`.up.sql` and `.down.sql`). It **reverses part of migration 004's design** ("no owner") **by a new migration** — migrations 001–007 are **not edited** (`006` stays reserved). Rules: [Job posting ownership](#job-posting-ownership-implemented). ✅ Verified on the Docker database: the 10 existing postings were kept, all with `created_by = NULL`; `down` then `up` worked.

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `created_by` | `bigint` | nullable, `REFERENCES users(id) ON DELETE SET NULL` (`job_postings_created_by_fkey`), indexed | **The owner** — the user who posted it, always taken from the logged-in user, never from a body, and never changed afterwards. `NULL` = **no owner** (posted before migration 008, or the owner was deleted) — only an admin may edit or delete such a posting. Returned as `createdBy` |

**Index:** `job_postings_created_by_idx` on `created_by` ("all postings of user X", and a fast `SET NULL` when a user is deleted).

**Why `ON DELETE SET NULL`** (not `CASCADE` like migration 003, not `RESTRICT`): deleting a user must not delete their postings — **`CASCADE` would also delete every application other people made to them** — and must not be blocked either (`RESTRICT` would break the admin's Delete). With `SET NULL` the posting stays, shown as **"No owner"**, and its applications are kept (✅ tested).

**Existing rows:** the migration adds the column **empty (`NULL`)** for every existing posting — the old owners from migration 003 were dropped by 004 and can't be restored. The seed gives each seeded posting a seeded user as its owner when users and postings are seeded together (✅). Its **`down` file** drops the index, the foreign key and the column.

### 📝 `applications` — implemented (migration 005)

> ✅ **Table implemented:** created by **migration `005_create_applications`** (its `down` file drops the table again), after the migration that removed the owner column (`004_drop_job_postings_user_id`). It follows the same style as the other tables (`bigint` identity ids, `snake_case` columns, `timestamptz` timestamps). ✅ **Model implemented:** `lib/models/application.ts`, with the [rules](#application--rules). ✅ **Routes implemented:** `ApiApplicationController` and the nested / direct [routes](#-api-job-postings-and-applications). ✅ **Pages implemented:** the Applications section on `/jobs/{id}` (add by choosing a user, change the status, remove), a read-only one on `/users/{id}`, and the **`/applications`** page listing every application (with the same status and remove actions); they read through three read-only joins, `getApplicationsWithUsersByJobPostingId`, `getApplicationsWithJobPostingsByUserId` and `getAllApplicationsWithDetails`. **Not yet:** a factory and seed for applications. `seed:fresh` empties `applications` through `CASCADE`.
>
> **Delete rule (CASCADE):** if a user or a job posting is deleted, all of its applications are deleted with it.

| Column | SQL type | Constraints | Note |
|---|---|---|---|
| `id` | `bigint` | `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY` | Auto-increment, never reused, like the other tables |
| `user_id` | `bigint` | `NOT NULL`, `REFERENCES users(id) ON DELETE CASCADE` | **Foreign key** to the **applicant**; same type as `users.id`. Deleting the user deletes their applications ([decision below](#decision-what-happens-to-applications-when-a-user-or-a-job-posting-is-deleted)) |
| `job_posting_id` | `bigint` | `NOT NULL`, `REFERENCES job_postings(id) ON DELETE CASCADE` | **Foreign key** to the **job posting applied to**; same type as `job_postings.id`. Deleting the posting deletes its applications ([decision below](#decision-what-happens-to-applications-when-a-user-or-a-job-posting-is-deleted)) |
| `status` | `text` | `NOT NULL`, `DEFAULT 'pending'`, `CHECK (status IN ('pending', 'accepted', 'rejected'))` | Where the application stands. A new application is `pending`; the `CHECK` makes PostgreSQL reject any other value (error `23514`) |
| `created_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | When the user applied; set by the database |
| `updated_at` | `timestamptz` | `NOT NULL`, `DEFAULT now()` | Set to `now()` by every update query (e.g. a status change) in the Model, no trigger — like the other tables |

**Table constraint.** `UNIQUE (user_id, job_posting_id)` (named `applications_user_id_job_posting_id_key`) — **one application per user and posting.** Applying twice to the same posting is rejected by PostgreSQL with a unique violation (`23505`). The API reports it as **409 Conflict** (see the [API](#-api-job-postings-and-applications)): the Application Model catches the `23505` itself and returns `already-applied`, which `ApiApplicationController` maps to 409 (the shared error helper would have made it a 400).

**Indexes.** PostgreSQL doesn't index foreign keys by itself, so each one gets its own index: `applications_user_id_idx` ("all applications of user X") and `applications_job_posting_id_idx` ("all applicants of posting Y"). They also let PostgreSQL apply the delete rule quickly when a user or a posting is deleted. (The unique constraint creates a third index, on `(user_id, job_posting_id)`.)

**Why `text` + `CHECK` for `status`.** A `CHECK` on a `text` column is easy to read and to change later with a new migration (e.g. adding a `withdrawn` status). A PostgreSQL `ENUM` type would also work, but changing its values is more awkward.

#### Decision: what happens to applications when a user or a job posting is deleted?

> ✅ **Decided and implemented: `ON DELETE CASCADE` on both foreign keys** (migration `005_create_applications`). Both options are kept below for reference.

**1. `user_id` — when the applicant is deleted**

| Option | What happens | Trade-off |
|---|---|---|
| **`ON DELETE CASCADE`** | The user **and all their applications** are deleted together | Simple; the existing Delete button and `DELETE /api/users/{id}` keep working. The postings lose that applicant from their lists, with no trace |
| **`ON DELETE RESTRICT`** | Deleting a user who has applied is **refused** until their applications are deleted | Keeps every application on record. But any user who ever applied can't be deleted without extra steps, and today's Delete would show an error |

**2. `job_posting_id` — when the job posting is deleted**

| Option | What happens | Trade-off |
|---|---|---|
| **`ON DELETE CASCADE`** | The posting **and all its applications** are deleted together | Simple; `DELETE /api/jobs/{id}` keeps working. Applicants lose the record that they applied |
| **`ON DELETE RESTRICT`** | Deleting a posting that has applications is **refused** | Protects applicants' history. But `DELETE /api/jobs/{id}` would fail for any posting with applicants until they're removed |

**Why `ON DELETE CASCADE` on both.**
- An application only means something while **both** its applicant and its posting exist (both columns are `NOT NULL`, so `SET NULL` isn't possible).
- Today's Delete actions (`DELETE /api/users/{id}`, the Delete button, `DELETE /api/jobs/{id}`) keep working without extra steps.
- With no owner column any more, deleting a user no longer deletes job postings — only that user's applications.

The trade-off is that application history disappears with the user or the posting. If keeping that history matters later, a better tool than `RESTRICT` would be to **close** postings instead of deleting them (e.g. a status on `job_postings`) — an open question below.

**Sample data.** Development sample data comes from the **factories** in `scripts/factories/` and the **seed** script `scripts/seed.mjs` (see [🌱 Factories and Seeding](docs/database.md#-factories-and-seeding)), which inserts 10 users, 8 announcements and 10 job postings with parameterized SQL (applications are not seeded). The factories follow the table rules: every user has a non-blank `name`, a **unique `email`** (it contains the user's number; the table enforces it since migration 007), an `age` between 22 and 45 (`>= 0`), a `department`, an `extra` object (some users get a `city`), two out of three a `graduation_year` (2012–2025), the role `graduate` and the bcrypt hash of `SEED_USER_PASSWORD` (no admin is seeded); every announcement has a non-blank `title` and `content`, a free-text `author` (sometimes empty, since it's optional — Option A), and fixed `created_at` / `updated_at` dates one day apart; every job posting has a realistic `title` (e.g. "Junior Data Analyst") and `company` (e.g. "Trendyol") that pass the JobPosting Model's rules (non-blank, trimmed, at most 200 characters), no owner, and fixed dates one day apart. A normal seed checks users + announcements together and job postings on their own (each group is seeded only if empty); `--fresh` runs `TRUNCATE users, announcements, job_postings RESTART IDENTITY CASCADE`, which also empties `applications`. Values are picked in order, not randomly, so every seed gives the same data.

**`updated_at`.** No table has a trigger: the Models set `updated_at = now()` in their `UPDATE` queries (implemented for all four tables).

**Naming.** Columns use `snake_case` (the usual PostgreSQL style), while the app uses `camelCase` (`createdAt`). The Models translate between them in small mapping functions (`toUser`, `toAnnouncement`, `toJobPosting`, `toApplication`), so the API's JSON didn't have to change.

**Read-only functions for the homepage** (no rules, no change to any table): `countUsers()`, `countDepartments()` (`count(DISTINCT nullif(btrim(department), ''))` — blank departments don't count, surrounding spaces are ignored, different spelling or capitals count separately), `countJobPostings()`, `getLatestJobPostings(limit)`, `countApplications()`, `countAnnouncements()` and `getLatestAnnouncements(limit)` (newest first, `LIMIT $1`; a limit outside 1–50 falls back to the default), and on `users`: `getNewestUsers(limit)` (newest first by `created_at`, then `id`) and `countUsersByDepartment(limit)` (`GROUP BY btrim(department)`, blank departments left out, the largest first, then by name — the same counting rule as `countDepartments()`). The homepage shows **People** (all users), not alumni and current students: the `users` table has no field that tells them apart (no `is_alumni` or `graduation_year`; the only dynamic `extra` key in the data is `city`) — that would need a new column, which is an open question.

**Queries.** Every query is plain SQL with `$1, $2, …` parameters — never built by string concatenation, so input like `x'); DROP TABLE users; --` is stored as plain text. Creates, updates and deletes use `… RETURNING`, so one query both changes and returns the row. A partial update (`PATCH`) uses one fixed `UPDATE` with a "was this field sent?" flag per column, and merges extra fields with `extra || $n::jsonb`.

---

## 🧭 API: job postings and applications

> **Job postings and applications: implemented** (✅ `ApiJobPostingController`, `ApiApplicationController`, verified with `curl` against the Docker database). Only the `?include=jobs` row is still planned. Bodies are JSON or form-data, like today's job postings API. "URL" means an id taken from the path; "body" means a field sent in the request body. Every route can also answer **503** `{"error": "service unavailable", "reason": "The database is not reachable. Try again later."}` or **500** `{"error": "internal error"}` ([Error shapes](#error-shapes-of-the-json-api)). The **Today** column says what exists now.

| Method | URL | What it does | Id from the URL | From the body | Success | Errors | Today |
|---|---|---|---|---|---|---|---|
| `POST` | `/api/jobs` | Create a job posting | — | `title` (required), `company`; any `id` / `userId` / `createdAt` is ignored. **Planned:** `company` required; also `city`, `description`, `employmentType`, `status`, `deadline` ([rules](#job-posting-rules-planned)) | **201** + the posting | 400 invalid data or body. **Planned:** the 400 for invalid data lists every field: `{ "error": "validation failed", "fields": { … } }` | ✅ **Implemented** (new fields and 400 shape **Planned**) |
| `GET` | `/api/jobs` | All postings, newest first | — | — | 200 | — | Implemented |
| `GET` | `/api/jobs/{id}` | One posting | `{id}` = **job posting** | — | 200 | 400 invalid id; 404 "No job posting with id …" | ✅ Implemented (no `userId`) |
| `PATCH` | `/api/jobs/{id}` | Change `title` and/or `company` | `{id}` = **job posting** | `title`, `company`. **Planned:** any of the new fields too; only the sent fields are checked, and the result must still be valid | 200 + the posting | 400; 404. **Planned:** 400 in the `fields` shape | ✅ Implemented (no owner; new fields **Planned**) |
| `DELETE` | `/api/jobs/{id}` | Delete the posting (and, by CASCADE, its applications) | `{id}` = **job posting** | — | **204**, no body | 400; 404 | ✅ Implemented |
| `POST` | `/api/jobs/{id}/applications` | The logged-in **graduate** applies to posting `{id}` | `{id}` = **job posting** | — (no body needed). ✅ **Since Week 10:** the applicant is always the logged-in user ("self"): a `userId` in the body is **ignored**, and so is a `status` (always `pending`) | **201** + the application (`status: "pending"`) | 401 guest; **403** an admin; 400 invalid posting id; 404 posting not found; **409** already applied. **Planned:** **409** `"Job posting is closed"` when the posting's `status` is `closed` (a passed deadline does not refuse) | ✅ **Implemented** (closed check **Planned**) |
| `GET` | `/api/jobs/{id}/applications` | The **applicants** of posting `{id}` | `{id}` = **job posting** | — | 200 (empty list is fine) | 400 invalid id; 404 posting not found | ✅ **Implemented** |
| `GET` | `/api/users/{id}/applications` | What user `{id}` **applied to** | `{id}` = **user** | — | 200 (empty list is fine) | 400 invalid id; 404 user not found | ✅ **Implemented** |
| `GET` | `/api/users/{id}?include=jobs` | The user, with a `jobs` list inside: the postings linked through `applications` | `{id}` = **user** | — (`include` is a **query** parameter) | 200 | 400 unknown `include` value; 404 user not found (as today) | Planned — see the [Decision](#decision-how-get-apiusersid-includes-a-users-jobs). Without `include`, the response stays exactly as today |
| `GET` | `/api/applications` | All applications | — | — | 200 | — | ✅ **Implemented** |
| `GET` | `/api/applications/{id}` | One application | `{id}` = **application** | — | 200 | 400; 404 | ✅ **Implemented** |
| `PATCH` | `/api/applications/{id}` | Change the **status only** | `{id}` = **application** | `status` (`pending`, `accepted`, `rejected`); `userId` / `jobPostingId` ignored | 200 + the application | 400 missing / invalid status, invalid id; 404 | ✅ **Implemented** |
| `DELETE` | `/api/applications/{id}` | Withdraw / remove the application | `{id}` = **application** | — | **204**, no body | 400; 404 | ✅ **Implemented** |
| `POST` | `/api/users/{id}/jobs` | Create a job posting **owned by** user `{id}` | `{id}` = **user** (the owner) | the same fields as `POST /api/jobs`; any `createdBy` / `userId` ignored | **201** + the posting (with `createdBy`) | 400; 401 `"login required"`; **403** `"not allowed"` when `{id}` is not the logged-in user (unless admin); 404 user not found | ✅ **Implemented** (Week 10, task 4) |
| `POST` | `/api/login` | Log in | — | `email`, `password` (JSON) | **200** `{ "token": "<JWT>" }` | 400 missing field or not JSON; **401** `"invalid email or password"` (the same for a wrong password, an unknown email and no password yet) | ✅ **Implemented** (Week 10, task 3) |
| `GET` | `/api/me` | The logged-in user | — (from the token: `Authorization: Bearer`) | — | **200** `{ "id", "name", "role" }` (role from the database) | **401** `"login required"` (no, broken or expired token, deleted user) | ✅ **Implemented** (Week 10, task 3) |

✅ **Who may call each route (Week 10, task 4):** every route above has the checks in [Who may do what](#who-may-do-what-implemented): **401** `{ "error": "login required" }` without a valid token where a login is needed, **403** `{ "error": "not allowed" }` for a forbidden action. Reading job postings stays public; `POST /api/jobs` takes the owner (`createdBy`) from the token.

**Removed, then partly back:** `POST /api/users/{id}/jobs` and `GET /api/users/{id}/jobs` depended on the owner column and were **deleted** with migration 004. ✅ **`POST /api/users/{id}/jobs` is back** since migration 008 (row above); `GET /api/users/{id}/jobs` is not (it answers 404). A user's applications come from `GET /api/users/{id}/applications`, and later `GET /api/users/{id}?include=jobs`.

#### Error shapes of the JSON API

The target is **one shape per kind of error**, the same for every API route:

| Status | Shape | Status of this design |
|---|---|---|
| **404** | `{ "error": "not found", "reason": "<clear sentence>" }`, e.g. `"No job posting with id 99999"`, `"No user with id 99999"`, `"No route matches GET /api/doesnotexist"` | ✅ **Implemented** for every API 404: the **404 guard** middleware (`withExists` in `lib/middleware/notFoundGuard.ts`) on every route with an `[id]` checks through the Model's get-by-id function that the row exists and answers this 404 **without calling the controller**; the controllers use the same helper (`notFound(reason)` in `lib/http/notFound.ts`) for a missing id in the body (`userId` in `POST /api/jobs/{id}/applications`) or a row deleted after the guard; a catch-all route (`app/api/[...path]/route.ts`) answers it for unknown API paths. Documented as the `NotFound` schema in `lib/openapi.ts` |
| **400** (validation) | `{ "error": "validation failed", "fields": { "<field>": "<message>", … } }` | ✅ **Implemented for `POST /api/register`** (built by `validationFailed()` in `lib/http/validationFailed.ts`; the `ValidationFailed` schema in `lib/openapi.ts`). **Planned — not implemented yet** for every other API: the target for ALL APIs (question 35), through the validation middleware in a later task. Until then the other routes answer `{ "error": "<message>" }` |
| **503** | `{ "error": "service unavailable", "reason": "The database is not reachable. Try again later." }` | ✅ **Implemented**: the **error handler** middleware (`withErrorHandler` in `lib/middleware/errorHandler.ts`, right after the logger in every API line) answers it when the database can't be reached (the container is stopped — `ENOTFOUND`, the connection is refused / reset / times out, PostgreSQL class `08`, `57P01`–`57P03`, `53300`) |
| **500** | `{ "error": "internal error" }` | ✅ **Implemented** by the same error handler for any other unexpected error. Neither 5xx body contains the error message, stack trace, SQL, table or constraint names, or file paths; the full error is logged **once** on the server (terminal), with the method and path, and appended as one entry to `logs/error.log` (`lib/log/errorFile.ts`; the file is git-ignored). Built by `lib/http/serverError.ts`; documented as the `ServerError` schema in `lib/openapi.ts` |
| 400 (other), 409 | `{ "error": "<message>" }`, e.g. 409 `"An account with this email already exists."` from `POST /api/register` | ✅ Implemented, unchanged — including the 400s for data the database rejects (`23505`, `23503`, `23514`, `23502`, `22P02`, `22003`), now answered by the error handler with the same messages |
| **401** (login needed) | `{ "error": "login required" }` | ✅ **Implemented (task 4)** on every route that needs a login: the [auth middleware](#auth-middleware-implemented) answers it for **no card, a bad card, an expired card or a deleted user**, before the 404 guard and before validation. Built by `loginRequired()` in `lib/http/unauthorized.ts`, with the header `WWW-Authenticate: Bearer` |
| **401** (login failed) | `{ "error": "invalid email or password" }` | ✅ **Implemented:** only from `POST /api/login` (`invalidLogin()`) — the **same** answer for a wrong password, an unknown email and a user without a password |
| **403** | `{ "error": "not allowed" }` | ✅ **Implemented (task 4):** a **valid** card, but the action is forbidden for this role (`requireRole` in the auth middleware) or this record (the controllers' "own" / "self" checks). Built by `notAllowed()` in `lib/http/forbidden.ts`; the `Forbidden` schema in `lib/openapi.ts` |

**401 = I don't know who you are. 403 = I know who you are, and the answer is no.** (✅ Implemented.) Neither body says which rule was broken or whether the record exists.

The guard only looks up ids that are whole numbers above 0; for anything else (`abc`, `0`) the controller answers **as before**: **400** for `abc` or `0` on job postings, applications and a user's applications, and for `abc` on announcements; **404** for `abc` or `0` on `/api/users/{id}` and for `0` on `/api/announcements/{id}` (question 10) — those 404s now in the shape above (`No user with id abc`). **Open item:** this difference is to be made consistent in the validation task.

#### Decision: how `GET /api/users/{id}` includes a user's jobs

> **Decision — to be confirmed.** The recommendation below is not final.

**Recommendation: a query parameter, `GET /api/users/{id}?include=jobs`.**
- It's the usual REST way to ask for related data (like `User.find(1, { include: "jobs" })`), and it keeps `GET /api/users/{id}` **unchanged** when `include` isn't sent, so nothing that uses the API today breaks.
- It can grow: `include` takes a comma-separated list (e.g. `include=jobs,applications` later). An **unknown value** gives **400**, so a typo doesn't silently return less data.
- It's served by one plain-SQL join (`applications JOIN job_postings`), not one query per job.

**What each included job contains (recommended):** the job posting's own fields, plus an `application` object for **this user's** application to it — so the job fields and the application fields don't get mixed up:

```json
{
  "id": 3,
  "name": "Elif Koç",
  "email": "elif.koc3@outlook.com",
  "jobs": [
    {
      "id": 7,
      "title": "Junior Developer",
      "company": "Acme",
      "createdAt": "2026-10-21T09:30:00.000Z",
      "updatedAt": "2026-10-21T09:30:00.000Z",
      "application": { "id": 12, "status": "pending", "appliedAt": "2026-10-22T08:00:00.000Z" }
    }
  ]
}
```

- `jobs` is **always an array** — `[]` if the user applied to nothing.
- Ordered by **most recent application first** (`applications.created_at DESC`).
- `application.appliedAt` is the application's `created_at`; `status` is its current status.
- **Alternative** (not recommended): flat fields such as `applicationStatus` on each job — shorter, but it mixes job and application data and gets crowded if more application fields are added.

---

## 🔧 Changes needed in the code

> **Status:** the **migration** (✅ `004_drop_job_postings_user_id`) and the **job-posting code changes** (✅) are **done** and verified against the Docker database. The `applications` table is **created** too (✅ migration `005_create_applications`). Its **Model** (✅ `lib/models/application.ts`) and **JSON API** (✅ `ApiApplicationController`, nested and direct routes) are done too. The **pages** are done too (✅ `/jobs`, `/jobs/new`, `/jobs/{id}` with its Applications section, `/jobs/{id}/edit`, the Applications section on `/users/{id}`, and `/applications`), with one shared design in the university colors (see [🎨 Design and theme](docs/design.md)). What's left is the include, an applications factory and seed, and the **planned Week 7 job posting fields and rules** ([below](#planned-job-posting-fields-and-rules)) with the validation middleware (later steps).

| Where | What depends on the owner today | Change needed |
|---|---|---|
| `migrations/003_create_job_postings.up.sql` | Creates `user_id … REFERENCES users(id) ON DELETE CASCADE` and `job_postings_user_id_idx` | ✅ **Done:** 003 **not edited**; the **new migration `004_drop_job_postings_user_id`** drops the foreign key, the index and the column. ✅ **Then:** `005_create_applications` created the `applications` table |
| `lib/models/jobPosting.ts` | The `JobPosting.userId` field, `user_id` in the SQL and mapping, `createJobPosting(userId, data)` with the user-must-exist check, `getJobPostingsByUserId`, `getOwnerOfJobPosting` | ✅ **Done:** no `userId` / `user_id`; `createJobPosting(data)`; the two owner functions, the user-must-exist rule and the `23503` handling removed. `validateJobPosting` and the invalid-id results kept. (The Models' log-and-rethrow was removed later, in Week 7: unexpected errors now go to the error handler middleware) |
| `lib/models/user.ts` | `getJobPostingsForUser(userId)` and the header comment about deleting a user's postings | ✅ **Done:** removed (the file is back to its Week 5 version). **Later:** "jobs through applications" for `?include=jobs` |
| `lib/controllers/ApiJobPostingController.ts` | `createForUser`, `getAllForUser`, the "User not found" mapping | ✅ **Done:** replaced by `create` (`POST /api/jobs`); `getAll`, `getById`, `update`, `delete` kept |
| `app/api/users/[id]/jobs/route.ts` | The nested routes `GET` / `POST /api/users/{id}/jobs` | ✅ **Done:** file and folder deleted; `POST` added to `app/api/jobs/route.ts` |
| `lib/openapi.ts` (Swagger) | `jobOwnerIdParam`, the nested path, `userId` in the schema and examples, the owner wording | ✅ **Done:** all removed; `POST /api/jobs` documented. ✅ The 7 applications routes documented (tag **API Applications**, `ApplicationStatus` enum). **Later:** `?include=jobs` |
| `lib/models/application.ts` | — (new) | ✅ **Done:** the Application Model and its [rules](#application--rules) |
| `lib/controllers/ApiApplicationController.ts`, `app/api/jobs/[id]/applications/`, `app/api/users/[id]/applications/`, `app/api/applications/` | — (new) | ✅ **Done:** `createForJob`, `getAllForJob`, `getAllForUser`, `getAll`, `getById`, `updateStatus`, `delete`; the nested routes take the parent id from the URL only |
| `lib/controllers/JobPostingController.ts`, `lib/controllers/ApplicationController.ts`, `app/jobs/`, `lib/views/jobs/`, `lib/views/applications/`, `app/users/[id]/page.tsx` | — (new pages) | ✅ **Done:** the job posting pages (`/jobs`, `/jobs/new`, `/jobs/{id}`, `/jobs/{id}/edit`), the Applications section on `/jobs/{id}` (add, change status, remove) and a read-only one on `/users/{id}`, built like the announcement pages. Two **read-only** Model functions were added for them: `getApplicationsWithUsersByJobPostingId`, `getApplicationsWithJobPostingsByUserId` (joins, no new rules) |
| `app/applications/page.tsx`, `lib/views/applications/ApplicationListView.tsx`, `lib/views/ui/`, `app/globals.css` | — (new page and design) | ✅ **Done:** the `/applications` page (`ApplicationController.getAll` → one more **read-only** join, `getAllApplicationsWithDetails`, no new rules) and the shared design: theme tokens from the logo's colors and reusable UI pieces |
| `lib/controllers/ApiUserController.ts`, `app/api/users/[id]/route.ts` | — (nothing depends on the owner) | Add the `include=jobs` option to `GET /api/users/{id}` (later task) |
| `scripts/factories/`, `scripts/seed.mjs` | **Nothing** — they didn't create job postings or use `user_id` | ✅ Verified: after migration 004, `TRUNCATE users, announcements … CASCADE` no longer emptied `job_postings`. ✅ **Done (later task):** `scripts/factories/jobPostingFactory.mjs` and 10 seeded job postings; `--fresh` now truncates `job_postings` itself (question 12) |
| `README.md` | Features, Project Structure, MVC tables, routes tables and request flow for `POST /api/users/{id}/jobs`, the migrations table | ✅ **Done:** updated to the owner-less job postings |
| `ddd.md` | — | ✅ **Done:** the owner removal, `applications` and the pages are marked implemented |

### Planned: job posting fields and rules

> **Planned — not implemented yet (Week 7 design).** What later tasks will have to change for the [planned columns](#planned-columns-migration-006) and the [Job posting rules (planned)](#job-posting-rules-planned). Rows created before the change and the seed must **stay valid** at every step.

| Where | Change needed |
|---|---|
| New migration `migrations/006_…up.sql` + `.down.sql` | Add `city`, `description`, `employment_type` (default `full-time`), `status` (default `open`), `deadline`; **first** fix existing rows (company `NULL` / empty → `'Unknown company'`, trim, cut over-long values, stop on titles under 3 characters), **then** add `NOT NULL` on `company` and the named `CHECK` constraints; a matching `down` file. Migrations 001–005 stay untouched ([details](#planned-columns-migration-006)) |
| `lib/models/jobPosting.ts` | `JobPosting` type, `JobPostingRow`, `COLUMNS`, `toJobPosting` and the SQL get the new fields (`employment_type` → `employmentType`; `deadline` read and returned as a `"YYYY-MM-DD"` text (✅ confirmed, question 33), e.g. `deadline::text` in the `SELECT` — `pg` would otherwise turn a `date` into a JavaScript `Date` at local midnight, which can shift the day). `validateJobPosting` implements rules 1–10 and returns **every** broken field (`{ error: "validation", fields }`); `updateJobPosting` reads the stored posting to validate the merged result and to know whether `deadline` changed (✅ confirmed: "changed" = different from the stored value, question 32). Limits change to 120 (`TITLE_MAX_LENGTH`, `COMPANY_MAX_LENGTH`) |
| `lib/controllers/ApiJobPostingController.ts` | Answer **400** `{ "error": "validation failed", "fields": { … } }` for validation results; bad body and invalid id keep `{ "error": "…" }` |
| Validation middleware (a later Week 7 task) | Apply the `{ "error": "validation failed", "fields": { … } }` shape to **every** API (users, announcements, applications as well as job postings) — ✅ confirmed as the target (question 35). Until then, every API keeps `{ "error": "<message>" }`. It is added to the middleware lines in `lib/middleware/index.ts` (✅ implemented today: logger → error handler → 404 guard), after the 404 guard, so every API route gets it. The same task makes invalid ids consistent: today `/api/users/abc` and `/api/users/0` answer 404 while `/api/jobs/abc` answers 400 (question 10) |
| `lib/models/application.ts`, `lib/controllers/ApiApplicationController.ts`, `lib/controllers/ApplicationController.ts` | `createApplication` refuses a **closed** posting inside the insert statement and returns `{ error: "job-posting-closed" }`; the API answers **409** `"Job posting is closed"`, the page shows the same message |
| `lib/controllers/databaseErrors.ts` | Consider mapping invalid-date errors (`22007`, `22008`) to a 400 like `22P02`, in case a bad date ever reaches the database |
| `lib/openapi.ts` (Swagger) | The new fields in the `JobPosting`, `JobPostingInput` and `JobPostingPatch` schemas (with the enums and length limits), `company` required, the new 400 shape with `fields`, and the 409 `"Job posting is closed"` on `POST /api/jobs/{id}/applications` |
| `scripts/factories/jobPostingFactory.mjs`, `scripts/seed.mjs` | Realistic `city` (e.g. Istanbul, Ankara, Izmir), `description`, a mix of `employment_type` and `status` values, and `deadline`s — most postings **7 to 60 days ahead** of the day the seed runs (Istanbul time) and a few with **no deadline** (✅ confirmed, open question 33); **every required field filled**; the seed's `INSERT` lists the new columns |
| `lib/controllers/JobPostingController.ts`, `app/jobs/actions.ts`, `lib/views/jobs/` | The `/jobs/new` and edit forms get the new fields (city, description, an employment-type and a status dropdown, a date input for the deadline) and show **each field's error next to it**; the list and detail pages show the new fields and the status (e.g. a `StatusBadge`-style badge for `open` / `closed`) |
| `README.md` | Features, the `job_postings` rules and fields, the routes tables, the migrations table (migration 006) and the request-flow example — as `AGENTS.md` requires for any data-layer change |
| `ddd.md` | Mark each part **implemented** as it is done |

### Users, roles and login: what was changed

> ✅ **Done (Week 10, tasks 2–5).** What had to change for [🔐 Users, roles and permissions](#-users-roles-and-permissions). Migrations 001–006 were **not edited**; existing rows and the seed stayed valid at every step.

| Where | Change needed |
|---|---|
| ✅ **Done:** `migrations/007_add_user_roles_and_passwords.up.sql` + `.down.sql` | `users.role` (`NOT NULL DEFAULT 'graduate'`, `CHECK (role IN ('graduate', 'admin'))`), `users.password_hash` (nullable `text`), the unique index on `lower(email)` (stop with the list of ids on duplicates), remove `role` / `password` / `password_hash` from `extra`; a matching `down` file; also `users.graduation_year` ([details](#new-columns-migration-007-implemented)) |
| ✅ **Done (task 4):** `migrations/008_add_job_postings_created_by.up.sql` + `.down.sql` | `job_postings.created_by bigint REFERENCES users(id) ON DELETE SET NULL`, nullable, `NULL` for existing rows, index `job_postings_created_by_idx`; a matching `down` file ([details](#owner-column-migration-008-implemented)) |
| `lib/models/user.ts` (the user model and its rules) | ✅ **Done (task 2):** `validateRegistration` / `registerUser` (sign-up rules, bcrypt hashing, role always `graduate`, `23505` → "email taken"), `password_hash` kept out of `COLUMNS`, `role` / `password` / `password_hash` / `confirmPassword` never stored in `extra`, `graduationYear` returned. **Still planned:** `role` and the mapping; `role`, `password`, `password_hash` added to the fields that are **never** stored in `extra`; sign-up rules (email required, password 8 characters to 72 bytes, role always `graduate`); hashing with a salted slow hash; `password_hash` kept **out of `COLUMNS`**, read only by a login-only function (e.g. `getUserForLogin(email)`); `createUser` / `replaceUser` / `updateUser` never touch `role` or `password_hash`; a separate admin-only function to set a password (and later a role) |
| `lib/models/jobPosting.ts` | ✅ **Done (task 4):** `createdBy` in the type, `created_by` in the SQL and mapping; `createJobPosting(data, ownerId)` with the owner as its own argument (never from `data`); the owner is never updated |
| `lib/models/application.ts` | ✅ **Done (task 4):** `getAllApplicationsWithDetails(onlyUserId?)` for "my applications" (`WHERE a.user_id = $1`); the applicant is always passed in by the controller from the token |
| ✅ **Done (task 3):** `lib/auth/token.ts`, `lib/auth/session.ts` | Sign and check the JWT with `JWT_SECRET` (`sub`, `role`, `iat`, `exp`; `jose`), the login cookie, the current user; passwords are hashed and compared in the User Model (`bcryptjs`) |
| ✅ **Done (task 2):** `app/api/register/route.ts`, `lib/controllers/ApiRegisterController.ts`, `lib/http/validationFailed.ts`; the page `app/register/` (form, Server Action, `/register/done`), `lib/controllers/RegisterController.ts`, `lib/views/register/RegisterForm.tsx`, the **Create account** link in the header | `POST /api/register` and the `/register` page ([Sign-up](#sign-up-implemented)) |
| ✅ **Done (task 3):** `app/api/login/route.ts`, `app/api/me/route.ts`, `lib/controllers/ApiAuthController.ts`, `lib/http/unauthorized.ts` | `POST /api/login` (200 `{ token }` / 401 `"invalid email or password"`) and `GET /api/me` (`{ id, name, role }`), each wrapped in `withApiMiddleware(...)` |
| ✅ **Done (task 4):** `app/api/users/[id]/jobs/route.ts` | `POST /api/users/{id}/jobs` (403 unless `{id}` is the logged-in user or an admin), wrapped in `withExistingResource("user", LOGGED_IN)(...)` |
| ✅ **Done (task 4):** `lib/middleware/auth.ts`, `lib/middleware/index.ts`, `lib/auth/permissions.ts`, `lib/auth/requestUser.ts`, `lib/http/forbidden.ts` | `withAuth` (read and check the card, load the user, **401** `"login required"`) and `requireRole` (**403** `"not allowed"`); the lines: logger → error handler → **auth** → 404 guard → validation (planned) → controller → model; every route file gives its access (`PUBLIC`, `LOGGED_IN`, `only(...)`); `requireLogin` / `allowOnly` for the pages and Server Actions; the rules in one file |
| ✅ **Done (task 4):** `lib/controllers/Api*Controller.ts` (ownership checks in the controllers) | "own" / "self" checks with the logged-in user: users (`{id}` = self for `PUT` / `PATCH`), job postings (owner from the token; edit / delete only by the owner or an admin; ownerless only by an admin), applications (applicant from the token, `userId` and `status` ignored; own list; withdraw own), register (403 for a logged-in graduate) |
| ✅ **Done (task 4):** page controllers, `app/users/actions.ts`, `app/jobs/actions.ts`, `app/announcements/actions.ts`, `app/register/actions.ts`, every page, `app/forbidden.tsx`, `next.config.ts` (`authInterrupts`) | **The same checks in every Server Action** before the Model is called; protected pages send guests to `/login?next=…` and show the 403 page otherwise; buttons a user can't use are hidden (a convenience only — "the button is not the rule"); the job posting page's Apply panel replaces the old "Add application" form |
| `lib/openapi.ts` (Swagger) | ✅ **Done (task 2):** `POST /api/register` (tag **API Register**), the `/register` and `/register/done` pages, the `RegisterInput` and `ValidationFailed` schemas, `graduationYear` in `User`. ✅ **Done (task 3):** the `bearerAuth` security scheme (the **Authorize** button), `POST /api/login`, `GET /api/me`, the `/login` page, the `Unauthorized` (401), `LoginInput`, `Token` and `Me` schemas. ✅ **Done (task 4):** `security` (the lock) and the **401** / **403** responses on every protected operation, from one table at the end of the file; `POST /api/users/{id}/jobs`; the `Forbidden` schema; `createdBy` in `JobPosting`; `userId` removed from the application input; `password_hash` in **no** schema |
| `scripts/seed.mjs`, `scripts/factories/` | ✅ **Done (task 2):** seed users get the hash of `SEED_USER_PASSWORD`, the role `graduate`, and some a graduation year. ✅ **Done (task 4):** seeded job postings get a seeded owner (`created_by`). ✅ **Done (task 5):** the separate **`seed:admin`** command (`scripts/seed-admin.mjs`, allowed in production) creates or promotes the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`; the `seed-admin` Compose service |
| Pages: `/login`, log out | ✅ **Done (task 3):** the `/login` page (email + password, one primary button **Log in**, a link to `/register`) storing the token in an `httpOnly` cookie; a **Log out** button (a form) in the header, which shows who is logged in; "You are logged out." on the homepage; `/register/done` links to `/login`. ✅ **Done (task 4):** guests don't see the people sections on the homepage. New page routes go into `lib/openapi.ts` and the README route tables (AGENTS.md) |
| `README.md` | ✅ **Done (tasks 2–8):** the **`## 🔐 Auth`** section (roles and who may do what, 401 vs 403, register, log in and out, Postman and Swagger, making yourself admin, the environment variables, how passwords and tokens are stored, the middleware line, menus, `/me` and `/admin`), the "Run from zero" steps with auth, the migrations table (007, 008), the routes tables |
| `.env.example` | **Placeholders only:** ✅ `SEED_USER_PASSWORD` (task 2), ✅ `JWT_SECRET` (task 3), ✅ `ADMIN_EMAIL`, `ADMIN_PASSWORD` (task 5). `.env` stays git-ignored |
| `docker-compose.yml` | ✅ `SEED_USER_PASSWORD` is passed to the `seed` service (task 2), ✅ `JWT_SECRET` to the `app` service (task 3) |
| `ddd.md` | Mark each part **implemented** as it is done |

### What broke, and what is fixed

Between migration 004 and the code update, the job-posting code still named the dropped `user_id` column in its SQL, so most job-posting requests would have failed at runtime (PostgreSQL error `42703`, answered as 500). **All of that is fixed now** (✅ verified with `curl` against the Docker database):

| File | What used `user_id` | Now |
|---|---|---|
| `lib/models/jobPosting.ts` | `COLUMNS` / `JobPostingRow` / `toJobPosting`, `createJobPosting`, `getAllJobPostings`, `getJobPostingById`, `updateJobPosting`, `getJobPostingsByUserId`, `getOwnerOfJobPosting` | ✅ Fixed — no `user_id`; the two owner functions removed |
| `lib/models/user.ts` | `getJobPostingsForUser` | ✅ Removed |
| `lib/controllers/ApiJobPostingController.ts` | `createForUser`, `getAllForUser`, `getAll`, `getById`, `update` | ✅ Fixed — `create`, `getAll`, `getById`, `update`, `delete` |
| Routes | `/api/users/{id}/jobs` (GET, POST), `/api/jobs` (GET), `/api/jobs/{id}` (GET, PATCH) | ✅ `/api/jobs` (GET, POST) and `/api/jobs/{id}` (GET, PATCH, DELETE) work; the nested route is gone (404) |
| `lib/openapi.ts` | Documented the nested routes and `userId` | ✅ Updated |
| `scripts/factories/`, `scripts/seed.mjs` | Nothing | Unchanged and working |
| Users and announcements (pages, API), `/api/health`, `/api/swagger` | Nothing | Unchanged and working |

**Existing rows.** Dropping `user_id` **permanently loses who created each existing job posting** — after migration 004 the database no longer knows it. The rows themselves are **kept**: every posting keeps its `id`, `title`, `company` and timestamps, so `GET /api/jobs` still lists them. The owners are **not** turned into applications, because owning a posting and applying to it mean different things. Migration 004's `down` file can add the column back, but only as **nullable and empty** — the old owner values can't be restored. If that information matters, it must be exported (e.g. `SELECT id, user_id FROM job_postings`) **before** migration 004 runs on that database — and `docker compose up` runs pending migrations automatically. Migration 003 hadn't been committed yet; even so, the rule was followed and a new migration was added rather than editing 003.

---

## ❓ Decisions and open questions

The job postings design added questions 11–15, the JobPosting Model 16–17, and the applications design 18–24. **The many-to-many change** (no owner column) **removes questions 11, 14 and 19**, which only made sense with an owner: 11 (what happens to a user's postings when the user is deleted), 14 (how a posting's user is chosen) and 19 (may a user apply to their own posting). It decides question 18 and adds questions 25–29. **The Week 7 job posting design** (planned) updates questions 13, 15, 16 and 22 and adds questions 30–37. The homepage numbers (Week 9) add question 38. **The Week 10 users-and-roles design** (✅ implemented in tasks 2–7) updates questions 6, 20, 25, 26 and 28 and adds questions 39–50 (question 19 comes back as question 46, since postings get an owner again); it decides questions 6, 25, 26, 39, 42 (the lifetime), 43, 44, 45, 46, 47, 48 and 50. **Still open from Week 10:** 40 (users without a password), 41 (one label for "no owner"), 42 (cancelling a token early) and 49 (the role in the users' JSON).

| # | Question | Status |
|---|---|---|
| 1 | **ORM or plain SQL?** ~~Supabase JS client, Prisma, Drizzle~~ — not chosen. | ✅ **Decided: PostgreSQL, no ORM (plain SQL), confirmed by the professor.** Implemented with the `pg` driver (one shared pool in `lib/db.ts`) |
| 2 | **Should `Announcement.author` reference a User** (Option B) or stay free text (Option A)? If it references a user: what happens to an author's announcements when the user is deleted, and how do non-user authors like "Alumni Office" work? | ✅ **Implemented: Option A** (`author text`, no `author_id`). Can be changed later with a new migration |
| 3 | **Do ids stay numeric** (auto-increment `bigint`) or switch to UUIDs? The routes, Swagger docs and the announcement id check (`/^\d+$/`) all assume whole-number ids today. | ✅ **Implemented: numeric** (`bigint GENERATED ALWAYS AS IDENTITY`, returned as a JS `number`) |
| 4 | **How to store dynamic User fields** — fixed columns, `jsonb`, or both? Should the API keep accepting *any* field at all? | ✅ **Implemented: option 3** — fixed columns + `extra jsonb`; the API still accepts any field |
| 5 | **Should `age` become a number?** In the in-memory version it was free text with no server-side check. | ✅ **Implemented: yes** — `integer` with `CHECK (age >= 0)`; the API returns it as a number, and the controllers reject an age that isn't a whole number with a 400 |
| 6 | **Should `email` be unique and format-checked?** Neither is enforced. | ✅ **Decided and implemented (Week 10, migration 007): unique in any letter case** (index on `lower(email)`, `NULL` and empty emails don't count); **sign-up requires** a valid email and stores it trimmed and in lower case ([columns](#new-columns-migration-007-implemented)). A duplicate through `POST /api/users` or the user forms gets a 400 (`23505`), through `POST /api/register` a 409. **Still open:** a format check for `POST /api/users`, `PUT`, `PATCH` and the user forms, which keep accepting any text |
| 7 | **Should users get `created_at` / `updated_at`** like announcements? | ✅ **Implemented in the table** (`updated_at` set on every change), but **not returned** by the API yet, to keep the users' JSON shape |
| 8 | **Empty values:** should cleared fields be stored as `""` or `NULL`? | **Partly decided:** text fields keep the old behaviour (`""`); a cleared `age` becomes `NULL` (an integer can't be `""`); fields never sent are `NULL` and left out of the JSON. Whether text fields should also become `NULL` is still open |
| 9 | **Trimming:** values are validated with `trim()` but stored with their surrounding spaces. Should they be trimmed before saving? | Still open (values are stored as sent, as before) |
| 10 | **Invalid ids:** an id like `abc` gives 400 for job postings, applications and announcements but 404 for users (and `0` gives 404 for users and announcements, 400 for job postings and applications). Should they all behave the same? | **Still open — to be settled in the validation task.** Kept exactly as before when the database was connected, and kept again by the 404 guard (it steps aside for ids that aren't whole numbers above 0). The users' 404 now uses the shared shape (`No user with id abc`) |
| 12 | **Seeding with `--fresh`:** `scripts/seed.mjs --fresh` runs `TRUNCATE users, announcements … CASCADE`. Since migration 004, job postings no longer reference users, so `--fresh` **keeps** them (✅ verified: 3 postings survived a `seed:fresh`); since migration 005 it also empties `applications` (through the `user_id` foreign key's CASCADE). Should the seed reset and create job postings explicitly? | ✅ **Decided and implemented: yes.** The seed creates 10 job postings (`jobPostingFactory.mjs`); `--fresh` runs `TRUNCATE users, announcements, job_postings RESTART IDENTITY CASCADE` (which also empties `applications`); a normal seed adds job postings only if `job_postings` is empty |
| 13 | **Should `company` be required** (`NOT NULL`) like `title`? | ✅ **Decided: optional** — the Model's rules allow it to be left out (empty → `NULL`). **Planned change (Week 7 design): required**, 1–120 characters, with `NOT NULL` in migration 006 ([rules](#job-posting-rules-planned)) |
| 15 | **More columns for job postings?** e.g. a description, location, link to apply, or closing date. | **Planned (Week 7 design):** `city`, `description`, `employment_type`, `status`, `deadline` ([planned columns](#planned-columns-migration-006)). A link to apply is still open |
| 16 | **Should the database also enforce the 200-character limits** (e.g. `CHECK (char_length(title) <= 200)` in a new migration)? Today only the Model checks them. | **Planned (Week 7 design): yes**, with new limits — `CHECK` constraints on `title` (3–120), `company` (1–120), `city`, `description`, `employment_type` and `status` in migration 006 |
| 17 | **Trimming:** job postings are trimmed before saving, but users and announcements are not (question 9). Should they all behave the same? | Open |
| 18 | **Applications: what happens when the applicant or the job posting is deleted?** See the [Decision](#decision-what-happens-to-applications-when-a-user-or-a-job-posting-is-deleted). | ✅ **Decided: `ON DELETE CASCADE` for both** `user_id` and `job_posting_id` (✅ implemented in migration `005_create_applications`) |
| 20 | **Status changes:** may any status change to any other (e.g. `rejected` back to `pending`)? Who may change it — the applicant, an admin? | **Who: ✅ decided and implemented (Week 10):** an **admin**, or the **owner of the posting** the application is for (task 7, question 47) — never the applicant ([permissions](#who-may-do-what-implemented)). **Which changes are allowed** is still open (any status to any other, today) |
| 21 | **Withdrawing:** should an applicant withdraw by **deleting** the application (as planned), or with a `withdrawn` status that keeps the record? | Open |
| 22 | **Keeping history:** should job postings be **closed** (e.g. an `is_open` / status column) instead of deleted, so their applications aren't lost? | **Planned (Week 7 design):** a `status` column (`open` / `closed`); a closed posting takes no new applications. Deleting stays possible (with `CASCADE`) |
| 23 | **After an `accepted` application,** can other users still apply to that posting, and should the other applications change status? | Open |
| 24 | **Seeding applications:** should the factories and seed create sample applications? `seed:fresh`'s `TRUNCATE users, announcements, job_postings … CASCADE` empties `applications` (✅ verified). | Open — to settle with the applications factory and seed (the table exists since migration 005) |
| 25 | **With no owner, how do we know who created a posting? Is that needed?** Today `user_id` records it; after the change nothing does. Options: not needed (postings are shared by the alumni office); a separate, optional "created by" column (not an owner in the relationship sense); or an admin-only feature once there is a login. | ✅ **Decided by the professor (Week 10): yes, a job posting has an owner** — `job_postings.created_by`, nullable, `ON DELETE SET NULL`, taken from the login. ✅ **Implemented (task 4)** by migration `008_add_job_postings_created_by` ([ownership](#job-posting-ownership-implemented)) |
| 26 | **Who may create, edit and delete job postings** once they have no owner? Without a login, anyone who can reach the API can. | ✅ **Decided (Week 10 slide) and implemented (task 4):** a logged-in **graduate** posts as themselves and edits or deletes **only their own** postings; an **admin** any posting (also ownerless ones); a **guest** none ([permissions](#who-may-do-what-implemented)) |
| 27 | **`include=jobs` format** — the query parameter, and each job with an `application` object inside. See the [Decision](#decision-how-get-apiusersid-includes-a-users-jobs). | **Decision — to be confirmed.** Recommended: `?include=jobs`, with `application: { id, status, appliedAt }` on each job |
| 28 | **Naming:** "jobs" means two things — `/api/jobs` lists **all** job postings, while a user's `jobs` (`?include=jobs`) are only the postings **they applied to**. Is that clear enough, or should the include be called `appliedJobs`? **Week 10:** with owners, a user also has the postings they **posted** (`created_by`) — a third meaning. | Open — now more pressing: e.g. `appliedJobs` and `postedJobs` |
| 29 | **Keep the owner information before dropping it?** | ✅ **Settled — nothing to keep:** the real (Docker) database had never applied migration 003, so `job_postings` didn't exist there; `docker compose up` applied 003 and 004 together, and no owner data was lost |
| 30 | **Placeholder for old rows without a company:** migration 006 must set a company before adding `NOT NULL`. Chosen in this design: **`'Unknown company'`**. Alternatives: refuse to migrate until they are fixed by hand, or delete those postings. | ✅ **Decided (confirmed): `'Unknown company'`.** Planned — not implemented yet (migration 006) |
| 31 | **Old titles outside 3–120 characters:** the current Model allows 1–200. This design cuts long titles to 120 and **stops the migration** for titles under 3, listing their ids. Is cutting acceptable, and are short real titles (`"QA"`, `"PM"`) a problem for the 3-character minimum? | ✅ **Decided (confirmed):** `title` / `company` values over 120 characters are **cut to 120**; a `title` under 3 characters **stops migration 006 with the list of ids**. Planned — not implemented yet |
| 32 | **A deadline in the past on update:** the rule checks the deadline only when it is set or changed. May an update **set** a past deadline (e.g. to record when a posting really ended)? This design says no. | ✅ **Decided (confirmed):** "changed" means **different from the stored value** (re-sending the same deadline skips the check), and **an update may NOT set a past deadline** — when the deadline changes, the new value must not be in the past (400). Planned — not implemented yet |
| 33 | **What is "today"** for "not in the past" — the server's date in UTC (like the dates the pages show) or in Istanbul time? And should the seed use fixed deadlines (repeatable, but they pass with time) or deadlines relative to the day it runs? | ✅ **Decided (confirmed):** `deadline` is **read and returned as `"YYYY-MM-DD"` text**; **"today" means Istanbul time (`Europe/Istanbul`)**, so a deadline of today's Istanbul date is allowed and yesterday's is not; the **seed** gives most postings a deadline **7 to 60 days ahead** of the day it runs, and a few **no deadline**. Planned — not implemented yet |
| 34 | **Should a passed deadline close a posting automatically** (or block applications)? This design says no: the deadline is **informational only**, closing is an explicit `status: closed`. | ✅ **Decided (confirmed):** the deadline is **informational only**; **only `status: closed` blocks applications**. Planned — not implemented yet |
| 35 | **The new 400 shape** `{ "error": "validation failed", "fields": { … } }` only applies to job postings; users, announcements and applications keep `{ "error": "…" }`. Should the others move to the same shape later? | ✅ **Decided (confirmed): yes — it is the target shape for ALL APIs**, applied to every API through the **validation middleware** in a later Week 7 task. Until then, the other APIs keep `{ "error": "<message>" }`. Planned — not implemented yet |
| 36 | **No duplicate `title` + `company` + `city`?** Considered and **left out for now**: two real postings can share all three (e.g. several places for the same internship), so a unique rule would block valid data. | **Decided: left out for now** |
| 37 | **Closing a posting:** what happens to its existing applications (e.g. `pending` ones) — unchanged, as in this design, or rejected automatically? Can a closed posting be reopened (this design: yes, `status: open`)? | **Open** |
| 38 | **Alumni vs. current students:** the homepage would like to count graduates and current students separately, but `users` has no field for it. Add one (e.g. `graduation_year` or an `is_alumni` flag) with a new migration, or keep counting "people"? | **Open** — until it is decided, the homepage shows **People** (all users) and no numbers are made up. **Week 10:** migration 007 added an optional `graduation_year` (set at sign-up), a first step; it doesn't yet tell graduates and students apart for existing users, who have none |
| 39 | **Creating the first admin:** today's seed refuses `NODE_ENV=production`. Should the admin step (`ADMIN_EMAIL`, `ADMIN_PASSWORD` from `.env`) be its own command allowed in production (e.g. `npm run seed:admin`), and should it also **promote** an existing user with that email? | ✅ **Decided and implemented (task 5):** its own command, `npm run seed:admin`, allowed in production; it creates the admin or promotes the existing user, sets the password only when given (and only when it differs), and never prints it |
| 40 | **Existing users without a password** (`password_hash = NULL`) can't log in. How do they get one — an admin "set password" action, a one-time link by email (needs mail sending), or deleting and signing up again? | **Open** — recommended: an admin-only "set password" action. ✅ Seed users get `SEED_USER_PASSWORD`; ✅ `npm run seed:admin` sets the admin's password; ✅ anyone with a password can change it on `/me` (task 7) — but that needs the current one, so the users from before migration 007 still can't log in |
| 41 | **"Former member":** a `NULL` `created_by` means **either** "posted before owners existed" **or** "the owner was deleted", and one nullable column can't tell them apart. Show one label for both, or keep the difference (e.g. a second column, or a placeholder owner)? | **Open** — until decided, the posting page shows **"No owner"** for any posting without an owner (task 4) |
| 42 | **Token lifetime and log out:** how long is a token valid (`exp`, e.g. 1 hour or 1 day)? A JWT can't be cancelled before it expires, so logging out only forgets it on that device. Is that enough, or is a deny-list or a `token_version` column needed? | ✅ **Decided and implemented (task 3): 1 day** (the token's `exp` and the cookie's max age). Logging out deletes the cookie. **Still open:** cancelling a token before it expires (a deny-list or a `token_version` column) |
| 43 | **Role from the token or from the database?** If the server trusts the `role` inside the token, a role change (or a deleted user) applies only at the next login. | ✅ **Decided — the database.** **Implemented (task 3)** for `GET /api/me` and the site header: they load the user by the token's `sub` and use the database role; a deleted user's token stops working at once. **Planned:** the auth middleware will do the same on every request |
| 44 | **Guests and the homepage:** "see users: guest no" hides `/users` and `/users/{id}`. Must the homepage also hide "Recently joined", "Meet our community" and "People by department" from guests? Are the counts (People, Departments) still fine to show? | ✅ **Implemented as recommended (task 4):** for guests the homepage leaves out "Recently joined", "Meet our community" and "People by department"; the counts stay. Its primary button becomes **Create an account** |
| 45 | **The "Add application" form** on `/jobs/{id}` lets anyone choose **any user** today, but the slide says "apply: self" and "admin: no". Replace it by an **Apply** button for the logged-in graduate, and may an admin still add an application for someone (e.g. one made on paper)? | ✅ **Implemented as the slide says (task 4):** the old form is gone; a logged-in graduate gets an **Apply for this job** button (and then their application with **Withdraw**), an admin the Applicants panel, a guest "Log in to apply". An admin can't add an application for someone (a paper application would need a new decision) |
| 46 | **May a graduate apply to their own posting?** (Question 19 again, now that postings have owners.) | ✅ **Decided and implemented (task 5): no.** The API answers **403** `{ "error": "not allowed" }`; the page shows "You can't apply to your own job posting." (`canApplyTo`). An application made before this decision stays |
| 47 | **May a posting's owner see its applicants and change their status?** | ✅ **Decided and implemented (task 7): yes** — the owner sees the applicants (`/me/jobs`, the posting's page, `GET /api/jobs/{id}/applications`) and may accept or reject them (`PATCH /api/applications/{id}`); removing an application stays the applicant's or an admin's (`canSeeApplicants`, `canChangeApplicationStatus`) |
| 48 | **Who makes other admins, and can an admin remove their own admin role?** | ✅ **Decided and implemented (task 5):** an admin changes roles in the admin panel (`/admin/users`); **an admin can't remove their own admin role or delete themselves**, and **the last admin can never be removed** (checked in the User Model inside a transaction). The first admin comes from `npm run seed:admin` (question 39) |
| 49 | **Is `role` returned with a user** (`GET /api/users`, `GET /api/users/{id}`)? | **Open** — recommended: not yet, to keep the users' JSON shape (like `created_at`, question 7). ✅ `GET /api/me` returns your own role (task 3), `/me` shows it (task 7), and the admin users table shows everyone's (task 5) |
| 50 | **Password rules:** at least 8 characters, at most 72 bytes (the bcrypt limit), nothing else? | ✅ **Implemented (Week 10, task 2):** at least 8 characters **with at least one letter and one number**, at most 72 bytes |

// User Model (the "M" in MVC).
// Owns the user data and the only functions allowed to read or change it.
// Stored in PostgreSQL (table "users", created by migrations/001_create_users.up.sql; role,
// password_hash and graduation_year added by 007_add_user_roles_and_passwords) and accessed with
// plain, parameterized SQL through lib/db.ts — no ORM. No HTTP or Next.js code here.
//
// password_hash is NEVER returned by the functions below: it isn't in COLUMNS, so no list, lookup,
// API answer or page can contain it. registerUser only writes it; verifyLogin only compares it.

import bcrypt from "bcryptjs";
import { query, transaction } from "@/lib/db";

// A stored user, in the same flat shape as before the database: id, name, the known optional
// fields, and any extra (dynamic) fields side by side. Only "name" is required.
export type User = {
  id: number;
  name: string;
  email?: string;
  age?: number;
  department?: string;
  graduationYear?: number;
  photoUrl?: string; // the profile photo's address (migration 010); missing = initials
  [field: string]: string | number | undefined;
};

// Data for creating or fully replacing a user: everything except the id.
// age may arrive as text from a form (e.g. "22"); the controllers check it is a whole number.
export type UserData = {
  name: string;
  [field: string]: string | number | undefined;
};

// Data for a partial update: any subset of fields, name included.
export type PartialUserData = Partial<UserData>;

// A row of the users table, as pg returns it (bigint comes back as a string)
type UserRow = {
  id: string;
  name: string;
  email: string | null;
  age: number | null;
  department: string | null;
  graduation_year: number | null;
  photo_url: string | null;
  extra: Record<string, string | number>;
};

// The columns every query returns (never password_hash, never photo_public_id; role isn't returned
// yet — ddd.md question 49)
const COLUMNS = "id, name, email, age, department, graduation_year, photo_url, extra";

// Fields that have their own column; every other field goes into the extra jsonb column.
// graduationYear is set only by registerUser for now: the other create / update functions ignore it.
const KNOWN_FIELDS = new Set(["id", "name", "email", "age", "department", "graduationYear", "photoUrl"]);

// Fields that are never stored from a request, not even in extra: the role is always decided by the
// server, and a password must never be stored as text (only registerUser stores its hash).
// The photo is set only by setPhoto (after the bytes were checked and Cloudinary stored it).
const NEVER_STORED = new Set([
  "role", "password", "password_hash", "passwordHash", "confirmPassword", "graduation_year",
  "photoUrl", "photo_url", "photoPublicId", "photo_public_id",
]);

// Turns a database row into the flat User shape the controllers and views use.
// Empty (NULL) columns are left out, like fields that were never sent.
function toUser(row: UserRow): User {
  const user: User = { id: Number(row.id), name: row.name };
  if (row.email !== null) user.email = row.email;
  if (row.age !== null) user.age = row.age;
  if (row.department !== null) user.department = row.department;
  if (row.graduation_year !== null) user.graduationYear = row.graduation_year;
  if (row.photo_url !== null) user.photoUrl = row.photo_url;
  // Dynamic fields come after the columns (a column always wins over an extra field of the same name;
  // a known field never comes from extra, so a photo address can only come from photo_url)
  for (const [key, value] of Object.entries(row.extra)) {
    if (!(key in user) && !KNOWN_FIELDS.has(key)) user[key] = value;
  }
  return user;
}

// Age column value: "" or missing → NULL, otherwise the number (the controllers validated it).
function toAge(value: string | number | undefined): number | null {
  return value === undefined || value === "" ? null : Number(value);
}

// Text column value: missing → NULL, otherwise the text as sent.
function toText(value: string | number | undefined): string | null {
  return value === undefined ? null : String(value);
}

// Every field that has no column of its own (undefined values are dropped).
function extraFields(data: PartialUserData): Record<string, string | number> {
  const extra: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!KNOWN_FIELDS.has(key) && !NEVER_STORED.has(key) && value !== undefined) extra[key] = value;
  }
  return extra;
}

// An id from a URL can be anything ("abc", "1.5"); only whole numbers can match a row.
function isValidId(id: number): boolean {
  return Number.isSafeInteger(id) && id > 0;
}

// ---- Registration (sign-up): the rules live here, in one place, for the API and the page ----

// What a sign-up form or body may send. Values are unknown: a JSON body can hold anything.
export type RegisterInput = { [field: string]: unknown };

// The fields that can have an error, each with the message shown next to it (page and API alike)
export type RegisterField = "name" | "email" | "password" | "confirmPassword" | "graduationYear" | "department" | "city";
export type RegisterFieldErrors = Partial<Record<RegisterField, string>>;

export type RegisterResult =
  | { user: User }
  | { error: "validation"; fields: RegisterFieldErrors }
  | { error: "email-taken"; message: string };

export const EMAIL_TAKEN = "An account with this email already exists.";

export const NAME_MIN = 2;
export const NAME_MAX = 100;
export const EMAIL_MAX = 254;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX_BYTES = 72; // bcrypt only uses the first 72 bytes of a password
export const TEXT_MAX = 100; // department and city
export const GRADUATION_YEAR_MIN = 1950;

// Cost of the bcrypt hash: 2^12 rounds — slow enough to make guessing expensive, fast enough for a
// sign-up (about a quarter of a second)
const BCRYPT_COST = 12;

// The name of the unique index on lower(email), created by migration 007
const EMAIL_UNIQUE_INDEX = "users_email_lower_key";

// The latest graduation year allowed: next year, in Istanbul time (ddd.md, "today" is Istanbul time)
export function graduationYearMax(): number {
  const year = new Intl.DateTimeFormat("en", { timeZone: "Europe/Istanbul", year: "numeric" }).format(new Date());
  return Number(year) + 1;
}

// A simple, standard check: something@something.something, no spaces. (Whether the address
// really exists can only be known by sending it an email.)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A value as trimmed text: undefined when it's missing or only spaces, null when it isn't text
function optionalText(value: unknown): string | undefined | null {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

// ---- The field rules, written once: sign-up (validateRegistration), editing your own profile
// (updateOwnProfile) and changing your password (changePassword) all use these ----

type ProfileValues = { name?: string; department?: string | null; city?: string | null; graduationYear?: number | null };

// Checks the profile fields. `partial`: only the fields that were sent are checked (editing); otherwise
// the name is required (sign-up). An empty optional field means "no value" (null).
function checkProfileFields(input: RegisterInput, partial: boolean): { values: ProfileValues; fields: RegisterFieldErrors } {
  const fields: RegisterFieldErrors = {};
  const values: ProfileValues = {};

  if (!partial || input.name !== undefined) {
    const name = optionalText(input.name);
    if (name === null || name === undefined || name.length < NAME_MIN || name.length > NAME_MAX) {
      fields.name = `Enter your name (${NAME_MIN} to ${NAME_MAX} characters).`;
    } else values.name = name;
  }

  // Optional; a whole number, sent as a number (JSON) or as text (forms, e.g. "2024")
  if (input.graduationYear !== undefined) {
    const rawYear = input.graduationYear;
    const yearText = typeof rawYear === "number" ? String(rawYear) : optionalText(rawYear);
    if (yearText === undefined) values.graduationYear = null;
    else {
      const max = graduationYearMax();
      const year = typeof yearText === "string" && /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
      if (Number.isInteger(year) && year >= GRADUATION_YEAR_MIN && year <= max) values.graduationYear = year;
      else fields.graduationYear = `Enter a year from ${GRADUATION_YEAR_MIN} to ${max}, or leave it empty.`;
    }
  }

  for (const key of ["department", "city"] as const) {
    if (input[key] === undefined) continue;
    const text = optionalText(input[key]);
    const label = key === "department" ? "The department" : "The city";
    if (text === null) fields[key] = `${label} must be text.`;
    else if (text !== undefined && text.length > TEXT_MAX) fields[key] = `${label} can be at most ${TEXT_MAX} characters.`;
    else values[key] = text ?? null;
  }
  return { values, fields };
}

// Checks a new password and its confirmation (typed twice). Passwords are checked as typed (never
// trimmed: a space can be part of a password). Returns the messages, keyed like the form's fields.
function checkNewPassword(password: unknown, confirmPassword: unknown, names: { password: string; confirm: string }): Record<string, string> {
  const fields: Record<string, string> = {};
  if (typeof password !== "string" || password === "") {
    fields[names.password] = "Choose a password.";
  } else if (password.length < PASSWORD_MIN || !/\p{L}/u.test(password) || !/\p{N}/u.test(password)) {
    fields[names.password] = `Use at least ${PASSWORD_MIN} characters, with at least one letter and one number.`;
  } else if (Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES) {
    fields[names.password] = `Use at most ${PASSWORD_MAX_BYTES} characters.`;
  }
  if (typeof confirmPassword !== "string" || confirmPassword === "") {
    fields[names.confirm] = "Type your password again.";
  } else if (confirmPassword !== password) {
    fields[names.confirm] = "The passwords don't match.";
  }
  return fields;
}

// The password rules of sign-up, for a password reset (/reset-password): the messages keyed
// "password" and "confirmPassword", or {} when both are fine
export function validateNewPassword(password: unknown, confirmPassword: unknown): Record<string, string> {
  return checkNewPassword(password, confirmPassword, { password: "password", confirm: "confirmPassword" });
}

// A salted bcrypt hash of a password that passed the rules (the plain password is never stored)
export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

// Checks a sign-up and returns the clean values, or every broken field at once.
// The role, id and password_hash are never read: whatever the input says, a new user is a graduate.
export function validateRegistration(input: RegisterInput):
  | { values: { name: string; email: string; password: string; department?: string; city?: string; graduationYear?: number } }
  | { fields: RegisterFieldErrors } {
  const { values: profile, fields } = checkProfileFields(input, false);

  const rawEmail = optionalText(input.email);
  const email = typeof rawEmail === "string" ? rawEmail.toLowerCase() : rawEmail;
  if (email === null || email === undefined) {
    fields.email = "Enter your email address.";
  } else if (email.length > EMAIL_MAX || !EMAIL_PATTERN.test(email)) {
    fields.email = "Enter a valid email address, like name@example.com.";
  }

  Object.assign(fields, checkNewPassword(input.password, input.confirmPassword, { password: "password", confirm: "confirmPassword" }));

  if (Object.keys(fields).length > 0) return { fields };
  return {
    values: {
      name: profile.name as string,
      email: email as string,
      password: input.password as string,
      department: profile.department ?? undefined,
      city: profile.city ?? undefined,
      graduationYear: profile.graduationYear ?? undefined,
    },
  };
}

// Signs up a new user: checks every rule, hashes the password (bcrypt, salted) and stores the user
// as a graduate. The plain password is never stored or logged; the result never holds the hash.
// A taken email is found by the database itself (the unique index on lower(email)), so two
// sign-ups at the same moment can't both get it.
export async function registerUser(input: RegisterInput): Promise<RegisterResult> {
  const checked = validateRegistration(input);
  if ("fields" in checked) return { error: "validation", fields: checked.fields };

  const { name, email, password, department, city, graduationYear } = checked.values;
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);

  try {
    const [row] = await query<UserRow>(
      `INSERT INTO users (name, email, department, graduation_year, extra, role, password_hash)
       VALUES ($1, $2, $3, $4, $5, 'graduate', $6)
       RETURNING ${COLUMNS}`,
      [name, email, department ?? null, graduationYear ?? null, city ? { city } : {}, passwordHash],
    );
    return { user: toUser(row) };
  } catch (error) {
    // Expected: the email is taken. Anything else goes on to the error handler (503 / 500).
    const { code, constraint } = error as { code?: unknown; constraint?: unknown };
    if (code === "23505" && constraint === EMAIL_UNIQUE_INDEX) {
      return { error: "email-taken", message: EMAIL_TAKEN };
    }
    throw error;
  }
}

// ---- Your own account (/me, PATCH /api/me, PUT /api/me/password) ----
// The id ALWAYS comes from the logged-in user (the controllers pass viewer.id) — never from a URL or a body.

export type OwnProfileResult = { user: User } | { error: "validation"; fields: RegisterFieldErrors } | { error: "not-found" };

// Changes your own name, department, city and graduation year — only the fields sent (the same rules
// as sign-up). Your email, role and password can't be changed here: the email is the login and stays
// as it is (ddd.md), the role is an admin's decision, the password has changePassword.
export async function updateOwnProfile(id: number, input: RegisterInput): Promise<OwnProfileResult> {
  const { values, fields } = checkProfileFields(input, true);
  if (Object.keys(fields).length > 0) return { error: "validation", fields };
  if (!isValidId(id)) return { error: "not-found" };
  const [row] = await query<UserRow>(
    `UPDATE users SET
       name            = CASE WHEN $2 THEN $3 ELSE name END,
       department      = CASE WHEN $4 THEN $5 ELSE department END,
       graduation_year = CASE WHEN $6 THEN $7::integer ELSE graduation_year END,
       extra           = CASE WHEN NOT $8 THEN extra
                              WHEN $9::text IS NULL THEN extra - 'city'
                              ELSE extra || jsonb_build_object('city', $9::text) END,
       updated_at      = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [
      id,
      values.name !== undefined, values.name ?? null,
      values.department !== undefined, values.department ?? null,
      values.graduationYear !== undefined, values.graduationYear ?? null,
      values.city !== undefined, values.city ?? null,
    ],
  );
  return row ? { user: toUser(row) } : { error: "not-found" };
}

export type ChangePasswordResult = { changed: true } | { error: "validation"; fields: Record<string, string> };

// Changes your own password: the current password must be right (bcrypt), the new one follows the
// sign-up rules and is typed twice. Only the new hash is stored; no password is ever logged.
// (Tokens that already exist stay valid until they expire — a JWT can't be cancelled; ddd.md Q42.)
export async function changePassword(id: number, input: RegisterInput): Promise<ChangePasswordResult> {
  const fields = checkNewPassword(input.newPassword, input.confirmPassword, { password: "newPassword", confirm: "confirmPassword" });
  if (typeof input.currentPassword !== "string" || input.currentPassword === "") {
    fields.currentPassword = "Enter your current password.";
  }
  if (Object.keys(fields).length > 0) return { error: "validation", fields };

  const [row] = await query<{ password_hash: string | null }>("SELECT password_hash FROM users WHERE id = $1", [id]);
  // No account, no password yet, or the wrong one: the same message (and a comparison either way)
  const hash = row?.password_hash ?? null;
  const matches = await bcrypt.compare(input.currentPassword as string, hash ?? DUMMY_HASH);
  if (!hash || !matches) return { error: "validation", fields: { currentPassword: "The current password is not correct." } };

  const newHash = await bcrypt.hash(input.newPassword as string, BCRYPT_COST);
  await query("UPDATE users SET password_hash = $2, updated_at = now() WHERE id = $1", [id, newHash]);
  return { changed: true };
}

// ---- Login: who is this? ----

// The roles a user can have (the CHECK on users.role, migration 007). A guest is not stored.
export type Role = "graduate" | "admin";

// The logged-in user, as GET /api/me and the site header show it (never the hash, never the photo's
// public id; photoUrl only when there is a photo)
export type Account = { id: number; name: string; role: Role; photoUrl?: string };

// A bcrypt hash (cost 12, like real ones) of a random value nobody knows. When the email is unknown
// or the user has no password yet, the password is compared with this, so a failed login takes
// about the same time whatever the reason — the timing doesn't tell which emails exist.
const DUMMY_HASH = "$2b$12$OlHUofsdrDW5vrFbmxKTF.9V3QMEJZ.iL1qFJTUhWAA9bUG/30Vtu";

// Checks an email and a password. Returns the account, or null — the SAME result for an unknown
// email, a wrong password and a user with no password (accounts from before migration 007).
// The email is trimmed and lower-cased (sign-up stores it that way; the lookup uses the unique
// index on lower(email)). The password is compared as typed and never stored or logged.
// `emailVerified` (migration 009) is only told AFTER the password matched, so it says nothing to
// someone who doesn't know the password.
export async function verifyLogin(email: string, password: string): Promise<(Account & { emailVerified: boolean }) | null> {
  const [row] = await query<{ id: string; name: string; role: Role; password_hash: string | null; email_verified_at: Date | null }>(
    `SELECT id, name, role, password_hash, email_verified_at
       FROM users
      WHERE lower(email) = $1 AND btrim(email) <> ''`,
    [email.trim().toLowerCase()],
  );

  const hash = row?.password_hash ?? null;
  const matches = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  if (!row || hash === null || !matches) return null;
  return { id: Number(row.id), name: row.name, role: row.role, emailVerified: row.email_verified_at !== null };
}

// The account that uses this email (any letter case), for sending it a link (verify, reset), or
// undefined. Never the password hash.
export async function findByEmail(email: string): Promise<{ id: number; name: string; email: string; emailVerified: boolean } | undefined> {
  const [row] = await query<{ id: string; name: string; email: string; email_verified_at: Date | null }>(
    `SELECT id, name, email, email_verified_at
       FROM users
      WHERE lower(email) = $1 AND btrim(email) <> ''`,
    [email.trim().toLowerCase()],
  );
  return row ? { id: Number(row.id), name: row.name, email: row.email, emailVerified: row.email_verified_at !== null } : undefined;
}

// The account with this id (its role read from the DATABASE, ddd.md question 43), or undefined if
// there is none — e.g. the user was deleted after their token was made.
export async function getAccountById(id: number): Promise<Account | undefined> {
  if (!isValidId(id)) return undefined;
  const [row] = await query<{ id: string; name: string; role: Role; photo_url: string | null }>(
    "SELECT id, name, role, photo_url FROM users WHERE id = $1",
    [id],
  );
  return row ? { id: Number(row.id), name: row.name, role: row.role, ...(row.photo_url !== null && { photoUrl: row.photo_url }) } : undefined;
}

// Adds a new user (the database assigns the id) and returns it.
export async function createUser(data: UserData): Promise<User> {
  const [row] = await query<UserRow>(
    `INSERT INTO users (name, email, age, department, extra)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${COLUMNS}`,
    [data.name, toText(data.email), toAge(data.age), toText(data.department), extraFields(data)],
  );
  return toUser(row);
}

// Returns every user, oldest first (an empty array if there are none).
export async function getAllUsers(): Promise<User[]> {
  const rows = await query<UserRow>(`SELECT ${COLUMNS} FROM users ORDER BY id`);
  return rows.map(toUser);
}

// Read-only counts for the homepage. COUNT returns a bigint, which pg gives back as text.
// How many users there are (the table has no graduate / student field, so this is "people").
export async function countUsers(): Promise<number> {
  const [row] = await query<{ count: string }>("SELECT count(*) AS count FROM users");
  return Number(row.count);
}

// How many different departments the users have; an empty or space-only department doesn't count,
// and surrounding spaces are ignored ("MIS" and " MIS " are one department; different spelling or
// capitals are different departments).
export async function countDepartments(): Promise<number> {
  const [row] = await query<{ count: string }>(
    "SELECT count(DISTINCT nullif(btrim(department), '')) AS count FROM users",
  );
  return Number(row.count);
}

// Read-only, for the homepage: the newest users (newest first), at most `limit` of them; a limit
// that isn't a whole number from 1 to 50 is treated as 4.
export async function getNewestUsers(limit: number): Promise<User[]> {
  const count = Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : 4;
  const rows = await query<UserRow>(
    `SELECT ${COLUMNS} FROM users ORDER BY created_at DESC, id DESC LIMIT $1`,
    [count],
  );
  return rows.map(toUser);
}

// Read-only, for the homepage: how many users each department has, the largest first (then by
// name), at most `limit` departments; a limit outside 1–50 is treated as 5. Same counting rule as
// countDepartments: surrounding spaces are ignored and an empty department doesn't count.
export async function countUsersByDepartment(limit: number): Promise<{ department: string; count: number }[]> {
  const count = Number.isInteger(limit) && limit >= 1 && limit <= 50 ? limit : 5;
  const rows = await query<{ department: string; count: string }>(
    `SELECT btrim(department) AS department, count(*) AS count
       FROM users
      WHERE nullif(btrim(department), '') IS NOT NULL
      GROUP BY btrim(department)
      ORDER BY count(*) DESC, btrim(department)
      LIMIT $1`,
    [count],
  );
  return rows.map((row) => ({ department: row.department, count: Number(row.count) }));
}

// Returns the user with this id, or undefined if there is none.
export async function getUserById(id: number): Promise<User | undefined> {
  if (!isValidId(id)) return undefined;
  const [row] = await query<UserRow>(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
  return row ? toUser(row) : undefined;
}

// Replaces the whole user with new data, keeping the same id.
// Fields not included in data are removed. Returns the updated user, or undefined if not found.
export async function replaceUser(id: number, data: UserData): Promise<User | undefined> {
  if (!isValidId(id)) return undefined;
  const [row] = await query<UserRow>(
    `UPDATE users
     SET name = $2, email = $3, age = $4, department = $5, extra = $6, updated_at = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [id, data.name, toText(data.email), toAge(data.age), toText(data.department), extraFields(data)],
  );
  return row ? toUser(row) : undefined;
}

// Changes only the fields given and keeps every other field as it was.
// Returns the updated user, or undefined if not found.
// Each column gets a "was it sent?" flag, so the SQL text never changes: an unsent field keeps
// its value, and extra fields are merged into the existing extra object (jsonb ||).
export async function updateUser(
  id: number,
  partialData: PartialUserData,
): Promise<User | undefined> {
  if (!isValidId(id)) return undefined;
  const sent = (field: string) => partialData[field] !== undefined;
  const [row] = await query<UserRow>(
    `UPDATE users SET
       name       = CASE WHEN $2 THEN $3 ELSE name END,
       email      = CASE WHEN $4 THEN $5 ELSE email END,
       age        = CASE WHEN $6 THEN $7::integer ELSE age END,
       department = CASE WHEN $8 THEN $9 ELSE department END,
       extra      = extra || $10::jsonb,
       updated_at = now()
     WHERE id = $1
     RETURNING ${COLUMNS}`,
    [
      id,
      sent("name"), toText(partialData.name),
      sent("email"), toText(partialData.email),
      sent("age"), toAge(partialData.age),
      sent("department"), toText(partialData.department),
      extraFields(partialData),
    ],
  );
  return row ? toUser(row) : undefined;
}

// Removes the user. Returns { photoPublicId } if it was deleted (the photo to remove from Cloudinary,
// or null), false if no user had this id, or "last-admin":
// THE LAST ADMIN CAN NEVER BE REMOVED (ddd.md, question 48). Checked inside one transaction that locks
// the admin rows first, so two admins removing each other at the same moment can't both succeed.
export async function deleteUser(id: number): Promise<{ photoPublicId: string | null } | false | "last-admin"> {
  if (!isValidId(id)) return false;
  return transaction(async (run) => {
    const admins = await run<{ id: string }>("SELECT id FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE");
    if (admins.length === 1 && Number(admins[0].id) === id) return "last-admin" as const;
    const [row] = await run<{ photo_public_id: string | null }>("DELETE FROM users WHERE id = $1 RETURNING photo_public_id", [id]);
    return row ? { photoPublicId: row.photo_public_id } : false;
  });
}

// ---- For the admin panel (read-only lists and the role) ----

// A user as the admin panel's table shows it (never the password hash)
export type AdminUser = Account & { email?: string; department?: string; createdAt: string };

// Every user, newest first, or only those whose name or email contains `search` (any letter case).
// The search text is a parameter, with % and _ escaped, so it is matched as plain text.
export async function searchUsers(search?: string): Promise<AdminUser[]> {
  const term = search?.trim() ? `%${search.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null;
  const rows = await query<{ id: string; name: string; role: Role; email: string | null; department: string | null; photo_url: string | null; created_at: Date }>(
    `SELECT id, name, role, email, department, photo_url, created_at
       FROM users
      WHERE $1::text IS NULL OR name ILIKE $1 OR email ILIKE $1
      ORDER BY created_at DESC, id DESC`,
    [term],
  );
  return rows.map((row) => ({
    id: Number(row.id),
    name: row.name,
    role: row.role,
    ...(row.email !== null && row.email !== "" && { email: row.email }),
    ...(row.department !== null && row.department !== "" && { department: row.department }),
    ...(row.photo_url !== null && { photoUrl: row.photo_url }),
    createdAt: row.created_at.toISOString(),
  }));
}

// How many admins and graduates there are (for the admin overview)
export async function countUsersByRole(): Promise<{ admins: number; graduates: number }> {
  const [row] = await query<{ admins: string; graduates: string }>(
    "SELECT count(*) FILTER (WHERE role = 'admin') AS admins, count(*) FILTER (WHERE role = 'graduate') AS graduates FROM users",
  );
  return { admins: Number(row.admins), graduates: Number(row.graduates) };
}

export type SetRoleResult = { account: Account } | { error: "not-found" | "invalid-role" | "last-admin" };

// Changes a user's role (graduate ↔ admin). WHO may do it is checked by the controller
// (lib/auth/permissions.ts); THE LAST ADMIN CAN NEVER BECOME A GRADUATE — checked here, in one
// transaction that locks the admin rows first.
export async function setUserRole(id: number, role: unknown): Promise<SetRoleResult> {
  if (role !== "graduate" && role !== "admin") return { error: "invalid-role" };
  if (!isValidId(id)) return { error: "not-found" };
  return transaction(async (run) => {
    const admins = await run<{ id: string }>("SELECT id FROM users WHERE role = 'admin' ORDER BY id FOR UPDATE");
    if (role === "graduate" && admins.length === 1 && Number(admins[0].id) === id) {
      return { error: "last-admin" as const };
    }
    const [row] = await run<{ id: string; name: string; role: Role }>(
      "UPDATE users SET role = $2, updated_at = now() WHERE id = $1 RETURNING id, name, role",
      [id, role],
    );
    return row ? { account: { id: Number(row.id), name: row.name, role: row.role } } : { error: "not-found" as const };
  });
}

// ---- Profile photos (migration 010; the photo itself lives at Cloudinary, lib/services/imageService.ts) ----
// WHO may change a photo (the user themself or an admin) is checked by the controller
// (lib/auth/permissions.ts, canChangePhoto). The rules about the FILE live here, checked on the server
// from the file's real bytes — never from its name or the type the browser claims.

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB
export const PHOTO_ERROR = "Please choose a JPEG, PNG or WebP image up to 2 MB.";

export type PhotoType = "image/jpeg" | "image/png" | "image/webp";

// The image type told by the file's first bytes ("magic numbers"), or null for anything else:
//   JPEG  FF D8 FF
//   PNG   89 50 4E 47 0D 0A 1A 0A
//   WebP  "RIFF" <4 bytes size> "WEBP"
function photoTypeOf(bytes: Uint8Array): PhotoType | null {
  const starts = (offset: number, signature: number[]) => signature.every((byte, index) => bytes[offset + index] === byte);
  if (bytes.length >= 3 && starts(0, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (bytes.length >= 8 && starts(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (bytes.length >= 12 && starts(0, [0x52, 0x49, 0x46, 0x46]) && starts(8, [0x57, 0x45, 0x42, 0x50])) return "image/webp";
  return null;
}

// Checks an uploaded photo: a non-empty file of at most 2 MB whose bytes are a JPEG, PNG or WebP.
// → the bytes and their real type, or the one message shown next to the field / in the API's 400.
export async function checkPhoto(file: unknown): Promise<{ bytes: Uint8Array; type: PhotoType } | { error: string }> {
  if (!(file instanceof Blob) || file.size === 0 || file.size > PHOTO_MAX_BYTES) return { error: PHOTO_ERROR };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.length > PHOTO_MAX_BYTES) return { error: PHOTO_ERROR };
  const type = photoTypeOf(bytes);
  return type ? { bytes, type } : { error: PHOTO_ERROR };
}

// Saves a new photo for the user and returns the OLD photo's public id (to remove it from Cloudinary
// AFTER the new one is saved), null if there was none, or "not-found" when the user doesn't exist.
// One transaction with the row locked, so two uploads at the same moment can't both keep the same
// old photo (each one removes exactly the photo it replaced).
export async function setPhoto(id: number, photo: { url: string; publicId: string }): Promise<{ oldPublicId: string | null } | "not-found"> {
  if (!isValidId(id)) return "not-found";
  return transaction(async (run) => {
    const [row] = await run<{ photo_public_id: string | null }>("SELECT photo_public_id FROM users WHERE id = $1 FOR UPDATE", [id]);
    if (!row) return "not-found" as const;
    await run("UPDATE users SET photo_url = $2, photo_public_id = $3, updated_at = now() WHERE id = $1", [id, photo.url, photo.publicId]);
    return { oldPublicId: row.photo_public_id };
  });
}

// Removes the user's photo (back to initials) and returns its public id (to remove it from
// Cloudinary), null if there was no photo, or "not-found" when the user doesn't exist.
export async function clearPhoto(id: number): Promise<{ oldPublicId: string | null } | "not-found"> {
  if (!isValidId(id)) return "not-found";
  return transaction(async (run) => {
    const [row] = await run<{ photo_public_id: string | null }>("SELECT photo_public_id FROM users WHERE id = $1 FOR UPDATE", [id]);
    if (!row) return "not-found" as const;
    if (row.photo_public_id !== null) {
      await run("UPDATE users SET photo_url = NULL, photo_public_id = NULL, updated_at = now() WHERE id = $1", [id]);
    }
    return { oldPublicId: row.photo_public_id };
  });
}

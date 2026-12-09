// Hand-written OpenAPI 3 spec for the API routes. Rendered by Swagger UI at /api/swagger.
// Keep this in sync when routes change.

const jsonError = (example: string) => ({
  description: example,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      example: { error: example },
    },
  },
});

// Every JSON 404 of the API has ONE shape (the NotFound schema): { error: "not found", reason }.
// The reason says what is missing, e.g. "No user with id 999" (lib/http/notFound.ts).
const notFoundResponse = (description: string, reason: string) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/NotFound" },
      example: { error: "not found", reason },
    },
  },
});

const userResponse = (description: string, example: object) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/User" },
      example,
    },
  },
});

const idParam = {
  name: "id",
  in: "path",
  required: true,
  description: "The user's id",
  schema: { type: "integer", example: 1 },
};

const notFound = notFoundResponse("No user has this id", "No user with id 999");

// A 400 that can happen for more than one reason: each reason is shown as a named example
const badRequest = (examples: Record<string, string>) => ({
  description: "Invalid request body",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Error" },
      examples: Object.fromEntries(
        Object.entries(examples).map(([summary, error]) => [
          summary.replace(/\W+/g, "_"),
          { summary, value: { error } },
        ]),
      ),
    },
  },
});

// The /users pages' forms run Next.js Server Actions. They aren't normal API endpoints, so no
// request body is documented for them; this note and these responses describe what really happens.
const SERVER_ACTION_NOTE =
  "**This is not a normal API endpoint, so no request body is documented here.** The browser " +
  "sends a `Next-Action` header holding an action ID that Next.js generates at build time (it " +
  "changes between builds), and React encodes the body in its own format. A plain POST from " +
  "Postman, curl or **Try it out** has no valid action ID, so it does not run the action and " +
  "changes no data.\n\n";

const serverActionResponses = {
  200: {
    description:
      "Sent by the page's own form: a React Server Components payload the browser uses to show " +
      "the result (a message, a validation error, or a redirect, which happens in the browser). " +
      "Validation errors also use status 200.",
    content: { "text/x-component": { schema: { type: "string" } } },
  },
  404: {
    description: "The `Next-Action` header doesn't match any Server Action in this build. No data is changed.",
  },
  500: {
    description:
      "A `multipart/form-data` POST without an action ID (e.g. from Postman or Try it out): " +
      "Next.js can't find the Server Action. No data is changed.",
  },
};

// Response for the HTML pages (/users, /users/{id}), which return a rendered web page, not JSON
const htmlResponse = (description: string) => ({
  description,
  content: { "text/html": { schema: { type: "string" } } },
});

// The 5xx answers of every JSON API route, from the error handler middleware (one ServerError
// schema). The body never contains the error message, stack trace, SQL or file paths; the full error
// is logged on the server only.
const serverError = {
  description:
    "Unexpected error. The full error is logged on the server only; the body never contains it.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ServerError" },
      example: { error: "internal error" },
    },
  },
};

const serviceUnavailable = {
  description: "The database is not reachable (e.g. it is stopped or restarting). Try again later.",
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ServerError" },
      example: {
        error: "service unavailable",
        reason: "The database is not reachable. Try again later.",
      },
    },
  },
};

// The email-link answers (verification, forgot / reset password)
const messageResponse = (description: string, message: string) => ({
  description,
  content: { "application/json": { schema: { $ref: "#/components/schemas/Message" }, example: { message } } },
});
const validationOrNotJson = {
  description: "A missing or invalid email (`validation failed`), or a body that isn't JSON",
  content: {
    "application/json": {
      examples: {
        "Invalid email": { value: { error: "validation failed", fields: { email: "Enter a valid email address, like name@example.com." } } },
        "Body is not JSON": { value: { error: "Request body must be JSON" } },
        "Captcha failed (forgot-password, when captcha is configured)": { value: { error: "captcha failed" } },
      },
    },
  },
};
const tooManyRequestsResponse = {
  description: "More than 3 tries for this email in 15 minutes. `Retry-After` says how many seconds to wait.",
  content: { "application/json": { example: { error: "too many requests", reason: "Try again in 12 minutes." } } },
};

const NOT_FORM_DATA = "Request body must be form-data";
const AGE_INVALID = '"age" must be a whole number (0 or more)';
// Example of a value PostgreSQL itself rejects (e.g. an age larger than an integer column allows)
const DB_REJECTED = "A number is out of range";
const NAME_REQUIRED = '"name" is required and must be a non-empty string';

// ---- Announcements ----

const announcementIdParam = {
  name: "id",
  in: "path",
  required: true,
  description: "The announcement's id (a whole number; anything else returns 400)",
  schema: { type: "integer", example: 1 },
};

const announcementResponse = (description: string, example: object) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Announcement" },
      example,
    },
  },
});

const exampleAnnouncement = {
  id: 1,
  title: "Alumni reunion",
  content: "Join us on campus on 12 June 2027.",
  author: "Alumni Office",
  createdAt: "2026-10-10T09:30:00.000Z",
  updatedAt: "2026-10-10T09:30:00.000Z",
};

const announcementNotFound = notFoundResponse("No announcement has this id", "No announcement with id 999");

const TITLE_REQUIRED = '"title" is required and must be a non-empty string';
const CONTENT_REQUIRED = '"content" is required and must be a non-empty string';
const INVALID_ANNOUNCEMENT_ID = 'Announcement id "abc" is not a valid number';

// ---- Job postings ----

// {id} in /api/jobs/{id}: the job posting's own id
const jobIdParam = {
  name: "id",
  in: "path",
  required: true,
  description: "The job posting's id (a whole number; anything else returns 400)",
  schema: { type: "integer", example: 1 },
};

const exampleJobPosting = {
  id: 1,
  title: "Junior Developer",
  company: "Acme",
  createdBy: 3,
  createdAt: "2026-10-21T09:30:00.000Z",
  updatedAt: "2026-10-21T09:30:00.000Z",
};

const jobPostingResponse = (description: string, example: object) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/JobPosting" },
      example,
    },
  },
});

// A job posting body can be sent as JSON or as form-data (so Postman works either way)
const jobPostingBody = (schemaName: string, example: object) => ({
  required: true,
  content: {
    "application/json": { schema: { $ref: `#/components/schemas/${schemaName}` }, example },
    "multipart/form-data": { schema: { $ref: `#/components/schemas/${schemaName}` } },
  },
});

const BAD_BODY = "Request body must be JSON (application/json) or form-data";
const jobPostingNotFound = notFoundResponse("No job posting has this id", "No job posting with id 999");

// ---- Applications ----

// {id} in /api/applications/{id}: the application's own id
const applicationIdParam = {
  name: "id",
  in: "path",
  required: true,
  description: "The application's id (a whole number; anything else returns 400)",
  schema: { type: "integer", example: 1 },
};

// {id} in the nested routes: the PARENT's id, taken from the URL
const applicationJobIdParam = {
  ...jobIdParam,
  description:
    "The job posting's id (a whole number; anything else returns 400). The application's job " +
    "posting comes only from here.",
};
const applicationUserIdParam = {
  name: "id",
  in: "path",
  required: true,
  description: "The user's id (a whole number; anything else returns 400)",
  schema: { type: "integer", example: 3 },
};

const APPLICATION_STATUSES = ["pending", "accepted", "rejected"];

const exampleApplication = {
  id: 1,
  userId: 3,
  jobPostingId: 1,
  status: "pending",
  createdAt: "2026-10-21T11:00:00.000Z",
  updatedAt: "2026-10-21T11:00:00.000Z",
};

const applicationResponse = (description: string, example: object) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/Application" },
      example,
    },
  },
});

const applicationListResponse = (description: string, example: object[]) => ({
  description,
  content: {
    "application/json": {
      schema: { type: "array", items: { $ref: "#/components/schemas/Application" } },
      example,
    },
  },
});

// An application body can be sent as JSON or as form-data (so Postman works either way)
const applicationBody = (schemaName: string, example: object) => ({
  required: true,
  content: {
    "application/json": { schema: { $ref: `#/components/schemas/${schemaName}` }, example },
    "multipart/form-data": { schema: { $ref: `#/components/schemas/${schemaName}` } },
  },
});

const BAD_STATUS = '"status" must be one of: pending, accepted, rejected';
const applicationNotFound = notFoundResponse("No application has this id", "No application with id 999");
const userNotFoundForApplication = notFoundResponse("No user has this id", "No user with id 999");
const alreadyApplied = {
  ...jsonError("User already applied to this job posting"),
  description:
    "This user already applied to this job posting (one application per user and posting; the " +
    "database's unique rule rejects the second one, even when two requests arrive at once)",
};

// The 400 of the /api/me routes: every broken field at once (ValidationFailed)
const fieldsResponse = (example: Record<string, string>) => ({
  description: "Every broken field at once, or a body that isn't JSON / form-data",
  content: {
    "application/json": {
      schema: { oneOf: [{ $ref: "#/components/schemas/ValidationFailed" }, { $ref: "#/components/schemas/Error" }] },
      example: { error: "validation failed", fields: example },
    },
  },
});
const FIELDS_400_PROFILE = fieldsResponse({ name: "Enter your name (2 to 100 characters)." });
const FIELDS_400_PASSWORD = fieldsResponse({ currentPassword: "The current password is not correct." });

// The photo routes (/api/me/photo, /api/users/{id}/photo): the same answers
const photoOperations = (who: "your" | "user {id}'s", tag: string, ids: { post: string; delete: string }) => ({
  post: {
    tags: [tag],
    operationId: ids.post,
    summary: `Upload ${who} profile photo`,
    description:
      "**multipart/form-data**, field `photo`: a **JPEG, PNG or WebP** (checked by the file's real bytes, " +
      "not its name or type), at most **2 MB**. Stored at Cloudinary as a 400×400 square around the face; " +
      "a new photo replaces the old one, which is removed from Cloudinary after the new one is saved. " +
      "The answer holds only `photoUrl` — never Cloudinary's public id.",
    requestBody: {
      required: true,
      content: { "multipart/form-data": { schema: { $ref: "#/components/schemas/PhotoUpload" } } },
    },
    responses: {
      200: {
        description: "Saved",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Photo" } } },
      },
      400: {
        description: "Not a JPEG / PNG / WebP, bigger than 2 MB, empty, or not multipart",
        content: {
          "application/json": {
            schema: { oneOf: [{ $ref: "#/components/schemas/ValidationFailed" }, { $ref: "#/components/schemas/Error" }] },
            examples: {
              "Wrong file": {
                value: { error: "validation failed", fields: { photo: "Please choose a JPEG, PNG or WebP image up to 2 MB." } },
              },
            },
          },
        },
      },
      500: serverError,
      503: {
        description: "Photo uploads are not configured (no CLOUDINARY_URL), Cloudinary refused or didn't answer in 10 seconds, or the database is down",
        content: {
          "application/json": {
            schema: { $ref: "#/components/schemas/ServerError" },
            examples: {
              "Not configured": { value: { error: "service unavailable", reason: "Photo uploads are not configured." } },
              "Upload failed": { value: { error: "service unavailable", reason: "The photo could not be uploaded. Try again later." } },
            },
          },
        },
      },
    },
  },
  delete: {
    tags: [tag],
    operationId: ids.delete,
    summary: `Remove ${who} profile photo`,
    description: "Back to initials; the photo is removed from Cloudinary too. Works even when uploads are not configured.",
    responses: {
      200: {
        description: "Removed (or there was none)",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Photo" }, example: { photoUrl: null } } },
      },
      500: serverError,
      503: serviceUnavailable,
    },
  },
});

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "IU Alumni API",
    version: "0.1.0",
    description:
      "API for IU Alumni, the alumni platform of Istanbul University (YBSB3001 Web Programming). " +
      "Users and announcements are stored in PostgreSQL (plain SQL, no ORM), so they survive " +
      "restarts; ids and timestamps are assigned by the database. The API and the HTML pages " +
      "share the same data: a user created with " +
      "POST /api/users appears at /users, and an announcement created with " +
      "POST /api/announcements appears at /announcements. A job posting's owner is the logged-in " +
      "user who posted it (POST /api/jobs or POST /api/users/{id}/jobs); users apply to postings " +
      "through applications (POST /api/jobs/{id}/applications).\n\n" +
      "**Who may do what.** Operations with a lock need a token: run `POST /api/login`, click " +
      "**Authorize** and paste the token. Without a valid token they answer **401** " +
      '`{ "error": "login required" }` (I don\'t know who you are); with a token but not the right ' +
      'role or record, **403** `{ "error": "not allowed" }` (I know who you are, and the answer is no). ' +
      "The auth middleware checks this BEFORE the 404 guard, so a guest gets 401, not 404. Each " +
      "operation says who may call it.",
  },
  tags: [
    { name: "Health", description: "Server status" },
    {
      name: "Unknown routes",
      description: "Every API path no route matches answers the JSON 404 { error, reason }",
    },
    { name: "API Users", description: "JSON API: create, read, update and delete users" },
    {
      name: "API Register",
      description:
        "JSON API: sign up (public). Creates an account with a password; the new user is always a " +
        "graduate. Log in with POST /api/login.",
    },
    {
      name: "Register (pages)",
      description: "The public sign-up page and its confirmation page",
    },
    {
      name: "Admin (pages)",
      description:
        "The admin panel (HTML, admins only): a guest is redirected to /login?next=…, a logged-in " +
        "graduate gets the 403 page. Its forms are Server Actions (app/admin/actions.ts) that check the " +
        "admin role themselves too — browser only, not REST endpoints.",
    },
    {
      name: "API Me",
      description:
        "Your own account (needs a token; Authorize first): change your profile and password, your " +
        "applications, the job postings you own. Always the logged-in user — there is no id in the URL, " +
        "and an id in the body is ignored, so nobody can read or change someone else's data here.",
    },
    {
      name: "Me (pages)",
      description:
        "The personal area (HTML, logged in only — a guest is sent to /login?next=…): /me (My profile and " +
        "Change password), /me/edit, /me/applications, /me/jobs. Always the logged-in user's own data.",
    },
    {
      name: "API Auth",
      description:
        "JSON API: log in and \"who am I\". `POST /api/login` gives a token (a JWT, valid for 1 day); " +
        "send it as `Authorization: Bearer <token>`. **In Swagger:** run `POST /api/login`, copy the " +
        "`token`, click **Authorize** and paste it (without the word Bearer). Then `GET /api/me` works. " +
        "No other route needs a token yet: the auth middleware is planned.",
    },
    {
      name: "Auth (pages)",
      description:
        "The login page. The pages keep the token in an httpOnly cookie. **Log out** is the " +
        "header's button on every page: a form that posts the `logoutAction` Server Action " +
        "(`app/login/actions.ts`), deletes the cookie and goes to `/` with \"You are logged out.\"",
    },
    {
      name: "Users (pages)",
      description:
        "HTML pages and browser forms that list, create, edit and delete the same users as the API",
    },
    {
      name: "API Announcements",
      description: "JSON API: create, read, update and delete announcements",
    },
    {
      name: "Announcements (pages)",
      description:
        "HTML pages and browser forms that list, create, edit and delete the same announcements " +
        "as the API",
    },
    {
      name: "API Job Postings",
      description:
        "JSON API for job postings. Everyone can list them (GET /api/jobs) and read one " +
        "(GET /api/jobs/{id}). A logged-in user posts one with POST /api/jobs (they become its " +
        "owner, `createdBy`) — or POST /api/users/{id}/jobs for themselves (an admin: for anyone). " +
        "Only the owner or an admin may change or delete it; a posting with no owner (`createdBy` " +
        "left out: posted before owners existed, or the owner was deleted) only an admin.",
    },
    {
      name: "API Applications",
      description:
        "JSON API for applications: the join between users and job postings (many-to-many). A " +
        "user applies with the nested route POST /api/jobs/{id}/applications (the posting comes " +
        "from the URL); a posting's applications are at GET /api/jobs/{id}/applications and a " +
        "user's at GET /api/users/{id}/applications. Read, change the status of, or delete one " +
        "application with /api/applications/{id}. Deleting a user or a job posting also deletes " +
        "its applications (ON DELETE CASCADE).",
    },
  ],
  paths: {
    "/api/{path}": {
      parameters: [
        {
          name: "path",
          in: "path",
          required: true,
          description:
            "Any path under /api (one or more segments) that no other route matches, e.g. " +
            "`doesnotexist` or `x/y/z`",
          schema: { type: "string", example: "doesnotexist" },
        },
      ],
      get: {
        tags: ["Unknown routes"],
        operationId: "unknownApiRoute",
        summary: "Any unknown API path → JSON 404",
        description:
          "A catch-all route (`app/api/[...path]/route.ts`) answers **every method** (GET, POST, PUT, " +
          "PATCH, DELETE) on an API path that no other route matches with the JSON 404, e.g. " +
          "`No route matches POST /api/x/y/z` (the query string is left out). Existing routes are " +
          "never reached by it. A wrong method on an existing path (e.g. `PUT /api/jobs`) is answered " +
          "by Next.js itself with **405**, no body.",
        responses: {
          404: notFoundResponse("No route matches this method and path", "No route matches GET /api/doesnotexist"),
        },
      },
    },
    "/api/health": {
      get: {
        tags: ["Health"],
        operationId: "getHealth",
        summary: "Is the app up and can it reach its database? (outside services reported)",
        description:
          "Public. **The deploy gate** (Week 12): CI and Render's health check call it, and a new " +
          "version goes live only when it answers 200. The status depends **only on the app and the " +
          "database** (`SELECT 1`). The outside services are **reported** but never turn it into 503, " +
          "so a mail outage or a machine without mail keys can't block a deploy: `mail` (the mail " +
          "check: connects and logs in, sends nothing), `photos` (Cloudinary's ping) — each `ok`, " +
          '`down` or `not configured`, with a 5-second timeout and kept for 30 seconds — and `captcha` ' +
          '(`configured` or `not configured`: Cloudflare has no ping, so only the setting is reported). ' +
          "The answer never says why a service is down; the reason is logged on the server.",
        responses: {
          200: {
            description: "The app and its database work (the services may be ok, down or not configured)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Health" },
                examples: {
                  "Everything ok": { value: { status: "ok", database: "ok", mail: "ok", photos: "ok", captcha: "configured", version: { commit: "abc1234", builtAt: "2026-12-09T10:00:00.000Z" } } },
                  "CI machine (no keys)": {
                    value: { status: "ok", database: "ok", mail: "not configured", photos: "not configured", captcha: "not configured" },
                  },
                  "Mail server down (still 200)": { value: { status: "ok", database: "ok", mail: "down", photos: "ok", captcha: "configured" } },
                },
              },
            },
          },
          503: {
            description: "The database can't be reached (stopped, or no connection within 5 seconds)",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/ServerError" },
                example: { error: "service unavailable", reason: "The database is not reachable. Try again later." },
              },
            },
          },
        },
      },
    },
    "/api/users": {
      get: {
        tags: ["API Users"],
        operationId: "listUsers",
        summary: "List all users",
        description:
          "Returns every user in the database, oldest first, or an empty array if there are none.",
        responses: {
          200: {
            description: "Array of users",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/User" } },
                example: [
                  { id: 1, name: "Ayman", email: "ayman@example.com" },
                  { id: 2, name: "Elif", department: "MIS", age: 23, city: "Istanbul" },
                ],
              },
            },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
      post: {
        tags: ["API Users"],
        operationId: "createUser",
        summary: "Create a user",
        description:
          "Send form-data. Only `name` is required. `email`, `age` and `department` are stored " +
          "in their own columns (`age` must be a whole number, and is returned as a number); every " +
          "other text field is stored as-is in the `extra` jsonb column and returned alongside the " +
          "others. The database assigns the `id`: an `id` field in the body is ignored, and so " +
          "are uploaded files.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/UserInput" },
            },
          },
        },
        responses: {
          201: userResponse("User created", {
            id: 1,
            name: "Ayman",
            email: "ayman@example.com",
            department: "MIS",
          }),
          400: badRequest({
            "Body is not form-data": NOT_FORM_DATA,
            "name missing or blank": NAME_REQUIRED,
            "age is not a whole number": AGE_INVALID,
            "value rejected by the database": DB_REJECTED,
          }),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/users/{id}": {
      parameters: [idParam],
      get: {
        tags: ["API Users"],
        operationId: "getUser",
        summary: "Get one user",
        responses: {
          200: userResponse("The user", { id: 1, name: "Ayman", email: "ayman@example.com" }),
          404: notFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      put: {
        tags: ["API Users"],
        operationId: "replaceUser",
        summary: "Replace a user",
        description:
          "Replaces the whole user with the form-data sent. Fields not sent are removed (columns " +
          "become empty, `extra` is replaced). `name` is required, `age` must be a whole number. " +
          "The `id` never changes.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/UserInput" },
            },
          },
        },
        responses: {
          200: userResponse("Updated user", { id: 1, name: "Ayman Ramadan", department: "MIS" }),
          400: badRequest({
            "Body is not form-data": NOT_FORM_DATA,
            "name missing or blank": NAME_REQUIRED,
            "age is not a whole number": AGE_INVALID,
            "value rejected by the database": DB_REJECTED,
          }),
          404: notFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      patch: {
        tags: ["API Users"],
        operationId: "updateUser",
        summary: "Update some fields of a user",
        description:
          "Changes only the fields sent and keeps all other fields (extra fields are merged into " +
          "`extra`). `name` is optional, but can't be blank if sent; `age` must be a whole number.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/UserPatch" },
            },
          },
        },
        responses: {
          200: userResponse("Updated user", {
            id: 1,
            name: "Ayman",
            email: "ayman@example.com",
            city: "Istanbul",
          }),
          400: badRequest({
            "Body is not form-data": NOT_FORM_DATA,
            "name sent but blank": NAME_REQUIRED,
            "age is not a whole number": AGE_INVALID,
            "value rejected by the database": DB_REJECTED,
          }),
          404: notFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      delete: {
        tags: ["API Users"],
        operationId: "deleteUser",
        summary: "Delete a user",
        description:
          "An admin can't delete **their own** account (403), and **the last admin can never be removed** " +
          "(409). The user's applications are deleted with them; their job postings stay, with no owner.",
        responses: {
          200: {
            description: "User deleted",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string" },
                    id: { type: "integer" },
                  },
                },
                example: { message: "User deleted", id: 1 },
              },
            },
          },
          404: notFound,
          409: jsonError("The last admin can't be removed."),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/register": {
      post: {
        tags: ["API Register"],
        operationId: "register",
        summary: "Sign up (create an account)",
        description:
          "Public: no login needed. Send JSON or form-data. `name`, `email`, `password` and " +
          "`confirmPassword` are required; `graduationYear`, `department` and `city` are optional. " +
          "The email is trimmed and stored in lower case; the password is stored only as a salted " +
          "bcrypt hash. **The new user is always a graduate:** any `role`, `id` or `password_hash` " +
          "in the body is ignored. The answer never contains the password or its hash. Every " +
          "broken field is listed at once in the 400 `validation failed` answer.\n\n" +
          "**Email verification:** after the account is saved, a verification email is sent (a link " +
          "`APP_URL/verify-email?token=…`, valid 24 hours, one use). `emailSent` in the answer says whether " +
          "it went out; when it is `false` the account is saved anyway — send it again with " +
          "`POST /api/verify-email/resend`. Logging in needs a verified email.\n\n" +
          "**Bot check:** when the server has `TURNSTILE_SECRET_KEY`, send `captchaToken` (the Cloudflare Turnstile " +
          "token); a missing or refused token gets 400 `{ \"error\": \"captcha failed\" }` and nothing is saved.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/RegisterInput" },
              example: {
                name: "Elif Koç",
                email: "elif.koc@example.com",
                password: "secret-pass1",
                confirmPassword: "secret-pass1",
                graduationYear: 2024,
                department: "Management Information Systems",
                city: "Istanbul",
                captchaToken: "XXXX.DUMMY.TOKEN.XXXX",
              },
            },
            "multipart/form-data": { schema: { $ref: "#/components/schemas/RegisterInput" } },
          },
        },
        responses: {
          201: userResponse("Account created: the new user (never the password or its hash)", {
            id: 12,
            name: "Elif Koç",
            email: "elif.koc@example.com",
            department: "Management Information Systems",
            graduationYear: 2024,
            city: "Istanbul",
            emailSent: true,
          }),
          400: {
            description:
              "Invalid data: every broken field with its message (`validation failed`), or a body " +
              "that isn't JSON / form-data (`{ \"error\": \"Request body must be JSON or form-data\" }`)",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/ValidationFailed" },
                    { $ref: "#/components/schemas/Error" },
                  ],
                },
                examples: {
                  "Several fields broken": {
                    value: {
                      error: "validation failed",
                      fields: {
                        name: "Enter your name (2 to 100 characters).",
                        email: "Enter a valid email address, like name@example.com.",
                        password: "Use at least 8 characters, with at least one letter and one number.",
                        confirmPassword: "The passwords don't match.",
                      },
                    },
                  },
                  "Body is not JSON or form-data": {
                    value: { error: "Request body must be JSON or form-data" },
                  },
                  "Captcha failed": { value: { error: "captcha failed" } },
                },
              },
            },
          },
          409: jsonError("An account with this email already exists."),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/login": {
      post: {
        tags: ["API Auth"],
        operationId: "login",
        summary: "Log in (get a token)",
        description:
          "Public. Send JSON `{ email, password }`. The email is trimmed and matched without case. " +
          "**Every failed login gets the same 401** — an unknown email, a wrong password and an " +
          "account with no password yet — so the answer never tells which emails exist. The token " +
          "is a JWT (HS256) whose payload holds only `sub` (the user id), `role`, `iat` and `exp` " +
          "(1 day).\n\n**Bot check:** when the server has `TURNSTILE_SECRET_KEY`, send `captchaToken` (the Cloudflare " +
          "Turnstile token); a missing or refused token gets 400 `{ \"error\": \"captcha failed\" }` before the " +
          "password is looked at.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/LoginInput" },
              example: { email: "ayse.yilmaz1@ogr.iu.edu.tr", password: "your-dev-password1", captchaToken: "XXXX.DUMMY.TOKEN.XXXX" },
            },
          },
        },
        responses: {
          200: {
            description: "Logged in: the token",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Token" },
                example: { token: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiZ3JhZHVhdGUiLCJzdWIiOiIxIn0.signature" },
              },
            },
          },
          400: {
            description: "A missing email or password, or a body that isn't JSON",
            content: {
              "application/json": {
                schema: {
                  oneOf: [
                    { $ref: "#/components/schemas/ValidationFailed" },
                    { $ref: "#/components/schemas/Error" },
                  ],
                },
                examples: {
                  "Missing field": {
                    value: { error: "validation failed", fields: { password: "Enter your password." } },
                  },
                  "Body is not JSON": { value: { error: "Request body must be JSON" } },
                  "Captcha failed": { value: { error: "captcha failed" } },
                },
              },
            },
          },
          401: {
            description: "Unknown email, wrong password or no password yet — always this one answer",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Unauthorized" },
                example: { error: "invalid email or password" },
              },
            },
          },
          403: {
            description:
              "The password is right, but the email isn't verified yet (only told AFTER the password " +
              "matched). Open the link in the verification email, or ask for a new one with " +
              "`POST /api/verify-email/resend`.",
            content: { "application/json": { schema: { $ref: "#/components/schemas/Error" }, example: { error: "email not verified" } } },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/verify-email/resend": {
      post: {
        tags: ["API Auth"],
        operationId: "resendVerification",
        summary: "Send the verification link again",
        description:
          "Public. JSON `{ email }`. Sends a new verification link (valid 24 hours; older unused links " +
          "stop working) to an account whose email isn't verified yet. For an unknown or already " +
          "verified email the answer is the same 200, so it doesn't tell who has an account. " +
          "**At most 3 per email per 15 minutes** (in memory). The token is never returned or logged.",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/EmailInput" }, example: { email: "elif.koc@example.com" } } },
        },
        responses: {
          200: messageResponse("Done (the same answer for any email)", "We sent a new link. Check your inbox, and your spam folder too."),
          400: validationOrNotJson,
          429: tooManyRequestsResponse,
          500: serverError,
          503: {
            description: "The account needs verifying, but the mail server didn't take the email",
            content: {
              "application/json": {
                example: { error: "email not sent", reason: "We couldn't send the link. Please try again in a few minutes." },
              },
            },
          },
        },
      },
    },
    "/api/forgot-password": {
      post: {
        tags: ["API Auth"],
        operationId: "forgotPassword",
        summary: "Ask for a password reset link",
        description:
          "Public. JSON `{ email, captchaToken }` (`captchaToken`: the Turnstile token, required when captcha is configured → otherwise 400 `captcha failed`). **Always the same 200 answer**, whether an account uses this email " +
          "or not. If one does, it gets a link `APP_URL/reset-password?token=…` (valid 1 hour, one use; " +
          "older unused reset links stop working). **At most 3 per email per 15 minutes** (in memory).",
        requestBody: {
          required: true,
          content: { "application/json": { schema: { $ref: "#/components/schemas/ForgotPasswordInput" }, example: { email: "elif.koc@example.com", captchaToken: "XXXX.DUMMY.TOKEN.XXXX" } } },
        },
        responses: {
          200: messageResponse("Always this answer", "If an account exists for this email, we sent a link."),
          400: validationOrNotJson,
          429: tooManyRequestsResponse,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/reset-password": {
      post: {
        tags: ["API Auth"],
        operationId: "resetPassword",
        summary: "Choose a new password with a reset link",
        description:
          "Public. JSON `{ token, password, confirmPassword }` — the token from the reset link. The " +
          "password follows the sign-up rules. On success the password is changed, the link is used, " +
          "every other unused reset link of that user is cancelled, and the email counts as verified. " +
          "A typo in the passwords doesn't use up the link.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ResetPasswordInput" },
              example: { token: "the-token-from-the-link", password: "new-secret-pass2", confirmPassword: "new-secret-pass2" },
            },
          },
        },
        responses: {
          200: messageResponse("Password changed", "Your password was changed. You can log in now."),
          400: {
            description: "The password rules (`validation failed`), a body that isn't JSON, or a link that doesn't work",
            content: {
              "application/json": {
                examples: {
                  "Password rules": { value: { error: "validation failed", fields: { confirmPassword: "The passwords don't match." } } },
                  "Link already used": { value: { error: "invalid token", reason: "already used" } },
                  "Link expired": { value: { error: "invalid token", reason: "expired" } },
                  "Link not valid": { value: { error: "invalid token", reason: "not valid" } },
                },
              },
            },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/me": {
      get: {
        tags: ["API Auth"],
        operationId: "me",
        summary: "The logged-in user",
        description:
          "Needs `Authorization: Bearer <token>` (the **Authorize** button). Returns the user the " +
          "token belongs to; the `role` is read from the **database**, not from the token, so a role " +
          "change shows at once.",
        security: [{ bearerAuth: [] }],
        responses: {
          200: {
            description: "The logged-in user",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Me" },
                example: { id: 1, name: "Ayşe Yılmaz", role: "graduate" },
              },
            },
          },
          401: {
            description: "No token, a broken or expired token, or the user was deleted",
            content: {
              "application/json": {
                schema: { $ref: "#/components/schemas/Unauthorized" },
                example: { error: "login required" },
              },
            },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
      patch: {
        tags: ["API Me"],
        operationId: "updateMyProfile",
        summary: "Change your profile",
        description:
          "Always YOUR account (the token) — never another user's. Only the fields sent: `name` " +
          "(2–100 characters), `department`, `city` (at most 100), `graduationYear` (1950 to next year; " +
          "empty clears it). Your `email` (it is how you log in), `role`, password and any `id` in the body " +
          "are ignored.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/ProfilePatch" },
              example: { department: "Management Information Systems", city: "Istanbul", graduationYear: 2024 },
            },
          },
        },
        responses: {
          200: userResponse("Your updated profile", { id: 3, name: "Elif Koç", email: "elif.koc@example.com", department: "Management Information Systems", graduationYear: 2024, city: "Istanbul" }),
          400: FIELDS_400_PROFILE,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/me/password": {
      put: {
        tags: ["API Me"],
        operationId: "changeMyPassword",
        summary: "Change your password",
        description:
          "Always YOUR account (the token). The current password must be right; the new one follows the " +
          "sign-up rules (at least 8 characters with a letter and a number) and is typed twice. Tokens " +
          "that already exist stay valid until they expire.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { $ref: "#/components/schemas/PasswordChange" },
              example: { currentPassword: "old-pass123", newPassword: "new-pass456", confirmPassword: "new-pass456" },
            },
          },
        },
        responses: {
          204: { description: "Password changed (no body)" },
          400: FIELDS_400_PASSWORD,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/me/photo": photoOperations("your", "API Me", { post: "uploadMyPhoto", delete: "removeMyPhoto" }),
    "/api/users/{id}/photo": {
      parameters: [idParam],
      ...photoOperations("user {id}'s", "API Users", { post: "uploadUserPhoto", delete: "removeUserPhoto" }),
    },
    "/api/me/applications": {
      get: {
        tags: ["API Me"],
        operationId: "myApplications",
        summary: "Your applications",
        description: "Always YOUR applications (the token), each with its job posting, newest first. No id in the URL.",
        responses: {
          200: {
            description: "Your applications (an empty array if none)",
            content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Application" } } } },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/me/jobs": {
      get: {
        tags: ["API Me"],
        operationId: "myJobPostings",
        summary: "The job postings you own",
        description:
          "Always YOUR postings (the token), each with `applicationCount` and its `applicants` (as the " +
          "owner you may see them — question 47).",
        responses: {
          200: {
            description: "Your postings (an empty array if none)",
            content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/JobPosting" } } } },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/users": {
      get: {
        tags: ["Users (pages)"],
        operationId: "usersPage",
        summary: "Graduates and students list page (HTML)",
        description:
          "Renders an HTML page with a grid of person cards (initials, name, department, city); " +
          "each card links to the person's page, where **Edit** and **Delete** are. The band's " +
          "**Add a graduate** button goes to `/users/new`. When there are no users yet, the page " +
          "shows \"No graduates yet.\" with one **Add a graduate** button instead.",
        responses: {
          200: htmlResponse("HTML page with the list of users"),
        },
      },
    },
    "/users/new": {
      get: {
        tags: ["Users (pages)"],
        operationId: "newUserPage",
        summary: "Add a graduate page (HTML)",
        description:
          "Renders an HTML form to add a user: name (required), email and age (optional).",
        responses: {
          200: htmlResponse("HTML page with the \"Add a graduate\" form"),
        },
      },
      post: {
        tags: ["Users (pages)"],
        operationId: "newUserFormAction",
        summary: "Add a user from the /users/new form (Server Action, browser only)",
        description:
          "Submitting the **Add a graduate** form sends the request to this URL. Next.js runs " +
          "`createUserAction` (`app/users/actions.ts`) → `UserController.create` with `name`, " +
          "`email` and `age`. On success the browser is redirected to the new user's page " +
          "`/users/{id}`; a missing name or an age that isn't a whole number is shown as an error " +
          "in the form, which keeps what was typed.\n\n" +
          SERVER_ACTION_NOTE +
          "**To create users from Postman or scripts, use `POST /api/users`.**",
        responses: serverActionResponses,
      },
    },
    "/users/{id}": {
      parameters: [idParam],
      get: {
        tags: ["Users (pages)"],
        operationId: "userPage",
        summary: "User profile page (HTML)",
        description:
          "Renders an HTML page showing every field of one user, with an **Edit** link, a " +
          "**Delete** button and a link back to the list.",
        responses: {
          200: htmlResponse("HTML page with the user's fields"),
          404: htmlResponse('HTML "We couldn\'t find that graduate or student." page, when no user has this id'),
        },
      },
      post: {
        tags: ["Users (pages)"],
        operationId: "userPageDeleteAction",
        summary: "Delete the user from their profile page (Server Action, browser only)",
        description:
          "The **Delete** button on `/users/{id}` asks the browser for confirmation, then submits to " +
          "this URL. Next.js runs `deleteUserAction` (`app/users/actions.ts`), which calls " +
          "`UserController.delete`. On success the browser is redirected to `/users`; if the user " +
          "no longer exists, \"User with id … not found\" is shown next to the button.\n\n" +
          SERVER_ACTION_NOTE +
          "**To delete users from Postman or scripts, use `DELETE /api/users/{id}`.**",
        responses: serverActionResponses,
      },
    },
    "/users/{id}/edit": {
      parameters: [idParam],
      get: {
        tags: ["Users (pages)"],
        operationId: "userEditPage",
        summary: "Edit user page (HTML)",
        description:
          "Renders an HTML form with the user's name, email and age pre-filled. Other fields " +
          "(department, …) are kept as they are when the form is saved.",
        responses: {
          200: htmlResponse("HTML page with the pre-filled edit form"),
          404: htmlResponse('HTML "We couldn\'t find that graduate or student." page, when no user has this id'),
        },
      },
      post: {
        tags: ["Users (pages)"],
        operationId: "userEditFormAction",
        summary: "Save the edit form (Server Action, browser only)",
        description:
          "Submitting the edit form sends the request to this URL. Next.js runs `updateUserAction` " +
          "(`app/users/actions.ts`), which calls `UserController.update` with `name`, `email` and " +
          "`age` (other fields are kept). On success the browser is redirected to `/users/{id}`; " +
          "a missing name, or a user that no longer exists, is shown as an error in the form.\n\n" +
          SERVER_ACTION_NOTE +
          "**To update users from Postman or scripts, use `PUT` or `PATCH /api/users/{id}`.**",
        responses: serverActionResponses,
      },
    },
    "/admin": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminOverviewPage",
        summary: "Admin overview (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin, a graduate → the 403 page). " +
          "The counts (people, admins, graduates, job postings, applications by status, announcements) and the newest items.",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/admin/users": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminUsersPage",
        summary: "Admin: users (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin/users, a graduate → the 403 page). " +
          "The users table with search by name or email (`?q=`), the role form, Edit and Delete. Its forms (change role, delete) are Server Actions: an admin can't remove their own admin role or delete themselves, and the last admin can never be removed.",
        parameters: [
          { name: "q", in: "query", required: false, description: "Search by name or email", schema: { type: "string" } },
        ],
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin/users" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/admin/jobs": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminJobsPage",
        summary: "Admin: job postings (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin/jobs, a graduate → the 403 page). " +
          "The job postings table with the owner (or No owner) and the applications count; set or change the owner, Edit, Delete (Server Actions).",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin/jobs" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/admin/applications": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminApplicationsPage",
        summary: "Admin: applications (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin/applications, a graduate → the 403 page). " +
          "Every application (applicant, job, status, date); change the status, Remove (Server Actions).",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin/applications" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/admin/announcements": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminAnnouncementsPage",
        summary: "Admin: announcements (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin/announcements, a graduate → the 403 page). " +
          "The announcements table with Edit and Delete; Post an announcement opens the announcement form.",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin/announcements" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/admin/mail": {
      get: {
        tags: ["Admin (pages)"],
        operationId: "adminMailPage",
        summary: "Admin: mail (HTML)",
        description:
          "Admins only (a guest → /login?next=/admin/mail, a graduate → the 403 page). " +
          "The mail connection (Connected / Not reachable with a short reason / Not configured), the sender " +
          "address (MAIL_FROM) and the mail host — never the account name, password or a token — and the form " +
          "\"Send a test email\" (recipient pre-filled with the admin's own email). The form is a Server Action " +
          "(sendTestEmailAction, browser only) that checks the admin role itself, validates the address, allows " +
          "at most 5 test emails per admin per 10 minutes, and shows the result as a one-time message.",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/admin/mail" },
          403: htmlResponse("A logged-in user who isn't an admin: the 403 page"),
        },
      },
    },
    "/me": {
      get: {
        tags: ["Me (pages)"],
        operationId: "myProfilePage",
        summary: "My profile (HTML)",
        description: "Logged in only (a guest → /login?next=/me); always YOUR data. Your details, an Edit button and the Change password form (a Server Action: the current password must be right).",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/me" },
        },
      },
    },
    "/me/edit": {
      get: {
        tags: ["Me (pages)"],
        operationId: "editMyProfilePage",
        summary: "Edit my profile (HTML)",
        description: "Logged in only (a guest → /login?next=/me/edit); always YOUR data. Name, department, city, graduation year (not the email, not the role). Its form is a Server Action.",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/me/edit" },
        },
      },
    },
    "/me/applications": {
      get: {
        tags: ["Me (pages)"],
        operationId: "myApplicationsPage",
        summary: "My applications (HTML)",
        description: "Logged in only (a guest → /login?next=/me/applications); always YOUR data. Each job posting you applied to, its status and date, and Withdraw (a Server Action, asks first).",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/me/applications" },
        },
      },
    },
    "/me/jobs": {
      get: {
        tags: ["Me (pages)"],
        operationId: "myJobPostingsPage",
        summary: "My job postings (HTML)",
        description: "Logged in only (a guest → /login?next=/me/jobs); always YOUR data. The postings you own, their applications count, Edit, Delete and their applicants with the status form (the owner may accept or reject).",
        responses: {
          200: htmlResponse("HTML page"),
          307: { description: "A guest: redirected to /login?next=/me/jobs" },
        },
      },
    },
    "/login": {
      get: {
        tags: ["Auth (pages)"],
        operationId: "loginPage",
        summary: "Log in page (HTML, public)",
        description:
          "Renders the login form: email, password and one **Log in** button, with links to " +
          "`/register` and **Forgot your password?** (`/forgot-password`). `?next=/some/path` says where to go after logging in; only a path on this " +
          "site (starting with a single `/`) is used, anything else goes to `/`.",
        parameters: [
          {
            name: "next",
            in: "query",
            required: false,
            description: "Where to go after logging in, e.g. `/jobs`",
            schema: { type: "string", example: "/jobs" },
          },
        ],
        responses: {
          200: htmlResponse("HTML page with the login form"),
        },
      },
      post: {
        tags: ["Auth (pages)"],
        operationId: "loginFormAction",
        summary: "Log in from the /login form (Server Action, browser only)",
        description:
          "Submitting the **Log in** form sends the request to this URL. Next.js runs `loginAction` " +
          "(`app/login/actions.ts`) → `AuthController.login` → the User Model's `verifyLogin`. On " +
          "success it sets the login cookie (`auth_token`: httpOnly, SameSite=Lax, Secure in " +
          "production, path `/`, 1 day) and redirects to the safe `next` path or `/` (a 303 when the " +
          "form was sent without JavaScript). A failed login shows \"The email or password is not " +
          "correct.\" and keeps the email, never the password. The right password for an email that " +
          "isn't verified yet shows \"Please verify your email first.\" with a **Send the link again** " +
          "form (`resendVerificationAction`).\n\n" +
          SERVER_ACTION_NOTE +
          "**To log in from Postman or scripts, use `POST /api/login`.**",
        responses: serverActionResponses,
      },
    },
    "/register": {
      get: {
        tags: ["Register (pages)"],
        operationId: "registerPage",
        summary: "Create an account page (HTML, public)",
        description:
          "Renders the sign-up form: name, email, password, confirm password (required), graduation " +
          "year, department and city (optional), and one **Create account** button.",
        responses: {
          200: htmlResponse("HTML page with the \"Create an account\" form"),
        },
      },
      post: {
        tags: ["Register (pages)"],
        operationId: "registerFormAction",
        summary: "Sign up from the /register form (Server Action, browser only)",
        description:
          "Submitting the **Create account** form sends the request to this URL. Next.js runs " +
          "`registerAction` (`app/register/actions.ts`) → `RegisterController.register` → the User " +
          "Model's `registerUser` (the same rules as `POST /api/register`). Each error is shown " +
          "next to its field; the form keeps what was typed except the two passwords, which come " +
          "back empty. A taken email shows \"An account with this email already exists.\" next to " +
          "the email field. On success the browser goes to `/register/done` (a 303 redirect when " +
          "the form was sent without JavaScript), after the verification email was sent (a failure " +
          "doesn't undo the sign-up).\n\n" +
          SERVER_ACTION_NOTE +
          "**To sign up from Postman or scripts, use `POST /api/register`.**",
        responses: serverActionResponses,
      },
    },
    "/register/done": {
      get: {
        tags: ["Register (pages)"],
        operationId: "registerDonePage",
        summary: "Account created page (HTML, public)",
        description:
          "Where the sign-up form goes after success. It says the account is saved and a link was sent " +
          "to the email (\"Check your inbox\"), or — when the mail server didn't take it — \"We saved " +
          "your account, but we couldn't send the link.\" Both offer a **Send the link again** form.",
        responses: {
          200: htmlResponse("HTML confirmation page"),
        },
      },
      post: {
        tags: ["Register (pages)"],
        operationId: "registerDoneResendAction",
        summary: "Send the link again (Server Action, browser only)",
        description:
          "Runs `resendVerificationAction` (`app/verify-email/actions.ts`): a new verification link, at " +
          "most 3 per email per 15 minutes. The same form is on `/login` and `/verify-email`.\n\n" +
          SERVER_ACTION_NOTE +
          "**From Postman or scripts, use `POST /api/verify-email/resend`.**",
        responses: serverActionResponses,
      },
    },
    "/verify-email": {
      get: {
        tags: ["Auth (pages)"],
        operationId: "verifyEmailPage",
        summary: "Verify your email (HTML, public — the link in the email)",
        description:
          "`?token=…` from the verification email. A valid token marks the email verified and is used " +
          "up: \"Your email is verified. You can log in now.\" with a **Log in** button. An invalid, " +
          "used or expired link says which (\"This verification link has already been used.\"), with a " +
          "**Send a new link** form (a Server Action, as on `/register/done`).",
        parameters: [{ name: "token", in: "query", required: true, description: "The token from the email's link", schema: { type: "string" } }],
        responses: { 200: htmlResponse("HTML page: verified, or why the link doesn't work") },
      },
    },
    "/forgot-password": {
      get: {
        tags: ["Auth (pages)"],
        operationId: "forgotPasswordPage",
        summary: "Forgot your password? (HTML, public)",
        description: "One email field and **Send me a link**.",
        responses: { 200: htmlResponse("HTML page") },
      },
      post: {
        tags: ["Auth (pages)"],
        operationId: "forgotPasswordFormAction",
        summary: "Ask for a reset link (Server Action, browser only)",
        description:
          "Runs `forgotPasswordAction`: always \"If an account exists for this email, we sent a link.\" " +
          "(at most 3 per email per 15 minutes).\n\n" +
          SERVER_ACTION_NOTE +
          "**From Postman or scripts, use `POST /api/forgot-password`.**",
        responses: serverActionResponses,
      },
    },
    "/reset-password": {
      get: {
        tags: ["Auth (pages)"],
        operationId: "resetPasswordPage",
        summary: "Choose a new password (HTML, public — the link in the email)",
        description:
          "`?token=…` from the reset email (valid 1 hour). A good link shows the new password form " +
          "(looking doesn't use the link); an invalid, used or expired one says which, with **Ask for a " +
          "new link** (`/forgot-password`).",
        parameters: [{ name: "token", in: "query", required: true, description: "The token from the email's link", schema: { type: "string" } }],
        responses: { 200: htmlResponse("HTML page") },
      },
      post: {
        tags: ["Auth (pages)"],
        operationId: "resetPasswordFormAction",
        summary: "Save the new password (Server Action, browser only)",
        description:
          "Runs `resetPasswordAction`: the sign-up password rules; on success the password is changed, " +
          "the link used, the other reset links cancelled and the email marked verified, then `/login` " +
          "with \"Your password was changed. You can log in now.\"\n\n" +
          SERVER_ACTION_NOTE +
          "**From Postman or scripts, use `POST /api/reset-password`.**",
        responses: serverActionResponses,
      },
    },
    "/api/announcements": {
      get: {
        tags: ["API Announcements"],
        operationId: "listAnnouncements",
        summary: "List all announcements",
        description:
          "Returns every announcement, newest first, or an empty array if there are none.",
        responses: {
          200: {
            description: "Array of announcements, newest first",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/Announcement" } },
                example: [
                  {
                    id: 2,
                    title: "Career fair",
                    content: "Meet employers in the main hall.",
                    createdAt: "2026-10-11T08:00:00.000Z",
                    updatedAt: "2026-10-11T08:00:00.000Z",
                  },
                  exampleAnnouncement,
                ],
              },
            },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
      post: {
        tags: ["API Announcements"],
        operationId: "createAnnouncement",
        summary: "Create an announcement",
        description:
          "Send form-data. `title` and `content` are required, `author` is optional. The database " +
          "assigns the `id` and sets `createdAt` and `updatedAt`; any other fields are ignored.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/AnnouncementInput" },
            },
          },
        },
        responses: {
          201: announcementResponse("Announcement created", exampleAnnouncement),
          400: badRequest({
            "Body is not form-data": NOT_FORM_DATA,
            "title missing or blank": TITLE_REQUIRED,
            "content missing or blank": CONTENT_REQUIRED,
          }),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/announcements/{id}": {
      parameters: [announcementIdParam],
      get: {
        tags: ["API Announcements"],
        operationId: "getAnnouncement",
        summary: "Get one announcement",
        responses: {
          200: announcementResponse("The announcement", exampleAnnouncement),
          400: badRequest({ "id is not a whole number": INVALID_ANNOUNCEMENT_ID }),
          404: announcementNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      put: {
        tags: ["API Announcements"],
        operationId: "replaceAnnouncement",
        summary: "Replace an announcement",
        description:
          "Replaces the announcement with the form-data sent. `title` and `content` are required; " +
          "`author` is removed if not sent. The `id` and `createdAt` never change, and `updatedAt` " +
          "is set to now.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/AnnouncementInput" },
            },
          },
        },
        responses: {
          200: announcementResponse("Updated announcement", {
            ...exampleAnnouncement,
            title: "Alumni reunion (new date)",
            content: "Moved to 19 June 2027.",
            author: undefined,
            updatedAt: "2026-10-12T14:00:00.000Z",
          }),
          400: badRequest({
            "id is not a whole number": INVALID_ANNOUNCEMENT_ID,
            "Body is not form-data": NOT_FORM_DATA,
            "title missing or blank": TITLE_REQUIRED,
            "content missing or blank": CONTENT_REQUIRED,
          }),
          404: announcementNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      patch: {
        tags: ["API Announcements"],
        operationId: "updateAnnouncement",
        summary: "Update some fields of an announcement",
        description:
          "Changes only the fields sent and keeps the rest. `title` and `content` are optional " +
          "here, but can't be blank if sent. `updatedAt` is set to now.",
        requestBody: {
          required: true,
          content: {
            "multipart/form-data": {
              schema: { $ref: "#/components/schemas/AnnouncementPatch" },
            },
          },
        },
        responses: {
          200: announcementResponse("Updated announcement", {
            ...exampleAnnouncement,
            content: "Join us on campus on 12 June 2027. Registration opens soon.",
            updatedAt: "2026-10-12T14:00:00.000Z",
          }),
          400: badRequest({
            "id is not a whole number": INVALID_ANNOUNCEMENT_ID,
            "Body is not form-data": NOT_FORM_DATA,
            "title sent but blank": TITLE_REQUIRED,
            "content sent but blank": CONTENT_REQUIRED,
          }),
          404: announcementNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      delete: {
        tags: ["API Announcements"],
        operationId: "deleteAnnouncement",
        summary: "Delete an announcement",
        responses: {
          200: {
            description: "Announcement deleted",
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  properties: {
                    message: { type: "string" },
                    id: { type: "integer" },
                  },
                },
                example: { message: "Announcement deleted", id: 1 },
              },
            },
          },
          400: badRequest({ "id is not a whole number": INVALID_ANNOUNCEMENT_ID }),
          404: announcementNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/announcements": {
      get: {
        tags: ["Announcements (pages)"],
        operationId: "announcementsPage",
        summary: "Announcements list page (HTML)",
        description:
          "Renders an HTML page with announcement cards, newest first (date, title, preview, " +
          "author); each card links to the announcement's page, where **Edit** and **Delete** are. " +
          "The band's **Post an announcement** button goes to `/announcements/new`. When there " +
          "are none yet, the page shows \"No announcements yet.\" with one **Post an " +
          "announcement** button instead.",
        responses: {
          200: htmlResponse("HTML page with the list of announcements"),
        },
      },
    },
    "/announcements/new": {
      get: {
        tags: ["Announcements (pages)"],
        operationId: "newAnnouncementPage",
        summary: "Post an announcement page (HTML)",
        description:
          "Renders an HTML form to post an announcement: title and content (required) and author " +
          "(optional).",
        responses: {
          200: htmlResponse("HTML page with the \"Post an announcement\" form"),
        },
      },
      post: {
        tags: ["Announcements (pages)"],
        operationId: "newAnnouncementFormAction",
        summary: "Post an announcement from the /announcements/new form (Server Action, browser only)",
        description:
          "Submitting the **Post an announcement** form sends the request to this URL. Next.js runs " +
          "`createAnnouncementAction` (`app/announcements/actions.ts`) → " +
          "`AnnouncementController.create` with `title`, `content` and `author`. On success the " +
          "browser is redirected to the new announcement's page `/announcements/{id}`; a missing " +
          "title or content is shown as an error in the form, which keeps what was typed.\n\n" +
          SERVER_ACTION_NOTE +
          "**To create announcements from Postman or scripts, use `POST /api/announcements`.**",
        responses: serverActionResponses,
      },
    },
    "/announcements/{id}": {
      parameters: [announcementIdParam],
      get: {
        tags: ["Announcements (pages)"],
        operationId: "announcementPage",
        summary: "Announcement page (HTML)",
        description:
          "Renders an HTML page with one announcement's title, author, dates and full content, " +
          "an **Edit** link, a **Delete** button and a link back to the list.",
        responses: {
          200: htmlResponse("HTML page with the announcement"),
          404: htmlResponse(
            'HTML "We couldn\'t find that announcement." page, when no announcement has this id or the id ' +
              "isn't a whole number",
          ),
        },
      },
      post: {
        tags: ["Announcements (pages)"],
        operationId: "announcementPageDeleteAction",
        summary: "Delete the announcement from its page (Server Action, browser only)",
        description:
          "The **Delete** button on `/announcements/{id}` asks the browser for confirmation, then " +
          "submits to this URL. Next.js runs `deleteAnnouncementAction` " +
          "(`app/announcements/actions.ts`), which calls `AnnouncementController.delete`. On " +
          "success the browser is redirected to `/announcements`; if the announcement no longer " +
          "exists, \"Announcement with id … not found\" is shown next to the button.\n\n" +
          SERVER_ACTION_NOTE +
          "**To delete announcements from Postman or scripts, use `DELETE /api/announcements/{id}`.**",
        responses: serverActionResponses,
      },
    },
    "/announcements/{id}/edit": {
      parameters: [announcementIdParam],
      get: {
        tags: ["Announcements (pages)"],
        operationId: "announcementEditPage",
        summary: "Edit announcement page (HTML)",
        description:
          "Renders an HTML form with the announcement's title, content and author pre-filled.",
        responses: {
          200: htmlResponse("HTML page with the pre-filled edit form"),
          404: htmlResponse(
            'HTML "We couldn\'t find that announcement." page, when no announcement has this id or the id ' +
              "isn't a whole number",
          ),
        },
      },
      post: {
        tags: ["Announcements (pages)"],
        operationId: "announcementEditFormAction",
        summary: "Save the announcement edit form (Server Action, browser only)",
        description:
          "Submitting the edit form sends the request to this URL. Next.js runs " +
          "`updateAnnouncementAction` (`app/announcements/actions.ts`), which calls " +
          "`AnnouncementController.update` with `title`, `content` and `author` (`createdAt` is " +
          "kept and `updatedAt` refreshed). On success the browser is redirected to " +
          "`/announcements/{id}`; a missing title or content, or an announcement that no longer " +
          "exists, is shown as an error in the form.\n\n" +
          SERVER_ACTION_NOTE +
          "**To update announcements from Postman or scripts, use `PUT` or " +
          "`PATCH /api/announcements/{id}`.**",
        responses: serverActionResponses,
      },
    },
    "/api/jobs": {
      get: {
        tags: ["API Job Postings"],
        operationId: "listJobPostings",
        summary: "List all job postings",
        description:
          "Returns every job posting, newest first, or an empty array if there are none.",
        responses: {
          200: {
            description: "Array of job postings, newest first",
            content: {
              "application/json": {
                schema: { type: "array", items: { $ref: "#/components/schemas/JobPosting" } },
                example: [
                  { ...exampleJobPosting, id: 2, title: "Data Analyst", company: "Trendyol" },
                  exampleJobPosting,
                ],
              },
            },
          },
          500: serverError,
          503: serviceUnavailable,
        },
      },
      post: {
        tags: ["API Job Postings"],
        operationId: "createJobPosting",
        summary: "Create a job posting",
        description:
          "Creates a job posting from the body (JSON or form-data). Only `title` and `company` are " +
          "read; any other field in the body (an id, a user id, timestamps, …) is ignored, because " +
          "the database assigns the `id` and timestamps, and **the owner (`createdBy`) is the logged-in user**. `title` is trimmed and " +
          "required (1–200 characters); `company` is optional, trimmed, at most 200 characters " +
          "(empty → no company).",
        requestBody: jobPostingBody("JobPostingInput", { title: "Junior Developer", company: "Acme" }),
        responses: {
          201: jobPostingResponse("Job posting created", exampleJobPosting),
          400: badRequest({
            "title missing": '"title" is required',
            "title empty": '"title" can\'t be empty',
            "title too long": '"title" can be at most 200 characters',
            "company too long": '"company" can be at most 200 characters',
            "body is not JSON or form-data": BAD_BODY,
          }),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/jobs/{id}": {
      parameters: [jobIdParam],
      get: {
        tags: ["API Job Postings"],
        operationId: "getJobPosting",
        summary: "Get one job posting",
        responses: {
          200: jobPostingResponse("The job posting", exampleJobPosting),
          400: badRequest({ "id is not a whole number": 'Job posting id "abc" is not a valid number' }),
          404: jobPostingNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      patch: {
        tags: ["API Job Postings"],
        operationId: "updateJobPosting",
        summary: "Update some fields of a job posting",
        description:
          "Changes only the fields sent (`title` and/or `company`, as JSON or form-data) and keeps " +
          "the rest; `updatedAt` is set to now. Any other field in the body is ignored. A `title` " +
          "that is sent can't be empty; an empty `company` removes it.",
        requestBody: jobPostingBody("JobPostingPatch", { company: "Acme Corp" }),
        responses: {
          200: jobPostingResponse("Updated job posting", {
            ...exampleJobPosting,
            company: "Acme Corp",
            updatedAt: "2026-10-21T10:00:00.000Z",
          }),
          400: badRequest({
            "title sent but empty": '"title" can\'t be empty',
            "title too long": '"title" can be at most 200 characters',
            "id is not a whole number": 'Job posting id "abc" is not a valid number',
            "body is not JSON or form-data": BAD_BODY,
          }),
          404: jobPostingNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      delete: {
        tags: ["API Job Postings"],
        operationId: "deleteJobPosting",
        summary: "Delete a job posting",
        description: "Removes the job posting. On success the response is **204 No Content** (no body).",
        responses: {
          204: { description: "Job posting deleted (no response body)" },
          400: badRequest({ "id is not a whole number": 'Job posting id "abc" is not a valid number' }),
          404: jobPostingNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/jobs/{id}/applications": {
      parameters: [applicationJobIdParam],
      get: {
        tags: ["API Applications"],
        operationId: "listJobPostingApplications",
        summary: "List the applications to a job posting",
        description:
          "Returns the applications to job posting `{id}` (its applicants), newest first. An " +
          "existing posting with no applications gives **200** with an empty array; a posting " +
          "that doesn't exist gives **404**.",
        responses: {
          200: applicationListResponse("Array of applications, newest first", [
            { ...exampleApplication, id: 2, userId: 5, status: "accepted" },
            exampleApplication,
          ]),
          400: badRequest({ "id is not a whole number": 'Job posting id "abc" is not a valid number' }),
          404: jobPostingNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      post: {
        tags: ["API Applications"],
        operationId: "createApplication",
        summary: "Apply to a job posting (yourself)",
        description:
          "The logged-in graduate applies to job posting `{id}`. **Self:** the applicant is always " +
          "the logged-in user — a `userId` in the body is ignored — and a new application is always " +
          "`pending` (a `status` in the body is ignored too). No body is needed. **The job posting " +
          "comes only from the URL.** A user can apply to the same posting only once (**409** the " +
          "second time).",
        responses: {
          201: applicationResponse("Application created", exampleApplication),
          400: badRequest({
            "posting id in the URL is not a whole number": 'Job posting id "abc" is not a valid number',
          }),
          404: notFoundResponse(
            "The job posting in the URL doesn't exist (answered by the 404 guard before the controller runs)",
            "No job posting with id 999",
          ),
          409: alreadyApplied,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/users/{id}/jobs": {
      parameters: [idParam],
      post: {
        tags: ["API Job Postings"],
        operationId: "createJobPostingForUser",
        summary: "Create a job posting owned by user {id}",
        description:
          "The same body and rules as `POST /api/jobs`, but the owner (`createdBy`) is user `{id}`. " +
          "Only for yourself (`{id}` = you) — an admin may post for any existing user. Any " +
          "`createdBy` or `userId` in the body is ignored.",
        requestBody: jobPostingBody("JobPostingInput", { title: "Junior Developer", company: "Acme" }),
        responses: {
          201: jobPostingResponse("Job posting created, owned by user {id}", exampleJobPosting),
          400: badRequest({
            "title missing": '"title" is required',
            "body is not JSON or form-data": BAD_BODY,
          }),
          404: notFoundResponse("The user in the URL doesn't exist (the 404 guard)", "No user with id 99999"),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/users/{id}/applications": {
      parameters: [applicationUserIdParam],
      get: {
        tags: ["API Applications"],
        operationId: "listUserApplications",
        summary: "List a user's applications",
        description:
          "Returns user `{id}`'s applications (what they applied to), newest first. An existing " +
          "user with no applications gives **200** with an empty array; a user that doesn't exist " +
          "gives **404**.",
        responses: {
          200: applicationListResponse("Array of applications, newest first", [
            { ...exampleApplication, id: 3, jobPostingId: 2 },
            exampleApplication,
          ]),
          400: badRequest({ "id is not a whole number": 'User id "abc" is not a valid number' }),
          404: userNotFoundForApplication,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/applications": {
      get: {
        tags: ["API Applications"],
        operationId: "listApplications",
        summary: "List all applications",
        description:
          "Returns every application, newest first, or an empty array if there are none. To " +
          "create one, use POST /api/jobs/{id}/applications.",
        responses: {
          200: applicationListResponse("Array of applications, newest first", [
            { ...exampleApplication, id: 2, userId: 5, status: "accepted" },
            exampleApplication,
          ]),
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
    "/api/applications/{id}": {
      parameters: [applicationIdParam],
      get: {
        tags: ["API Applications"],
        operationId: "getApplication",
        summary: "Get one application",
        responses: {
          200: applicationResponse("The application", exampleApplication),
          400: badRequest({ "id is not a whole number": 'Application id "abc" is not a valid number' }),
          404: applicationNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      patch: {
        tags: ["API Applications"],
        operationId: "updateApplicationStatus",
        summary: "Change the status of an application",
        description:
          "Changes **only** `status` (JSON or form-data) and sets `updatedAt` to now. `status` is " +
          "required and must be exactly `pending`, `accepted` or `rejected`. Anything else in the " +
          "body (`userId`, `jobPostingId`, `id`, …) is ignored: an application's user and job " +
          "posting never change.",
        requestBody: applicationBody("ApplicationStatusPatch", { status: "accepted" }),
        responses: {
          200: applicationResponse("Updated application", {
            ...exampleApplication,
            status: "accepted",
            updatedAt: "2026-10-22T09:00:00.000Z",
          }),
          400: badRequest({
            "status missing or not allowed": BAD_STATUS,
            "id is not a whole number": 'Application id "abc" is not a valid number',
            "body is not JSON or form-data": BAD_BODY,
          }),
          404: applicationNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
      delete: {
        tags: ["API Applications"],
        operationId: "deleteApplication",
        summary: "Delete an application",
        description: "Removes the application. On success the response is **204 No Content** (no body).",
        responses: {
          204: { description: "Application deleted (no response body)" },
          400: badRequest({ "id is not a whole number": 'Application id "abc" is not a valid number' }),
          404: applicationNotFound,
          500: serverError,
          503: serviceUnavailable,
        },
      },
    },
  },
  components: {
    schemas: {
      User: {
        type: "object",
        required: ["id", "name"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Ayman" },
          email: { type: "string", example: "ayman@example.com" },
          age: { type: "integer", minimum: 0, example: 22 },
          department: { type: "string", example: "MIS" },
          graduationYear: { type: "integer", minimum: 1950, example: 2024 },
          photoUrl: {
            type: "string",
            format: "uri",
            description: "The profile photo (Cloudinary). Left out when there is none. Set only by the photo routes.",
            example: "https://res.cloudinary.com/demo/image/upload/v1/iu-alumni/avatars/abc123.jpg",
          },
        },
        additionalProperties: { type: "string" },
        description:
          "`email`, `age` (an integer), `department` and `graduationYear` (an integer, set at " +
          "sign-up) are included when they have a value; any other (dynamic) fields, stored in the " +
          "`extra` jsonb column, are included as strings. **Never** included: the password hash, " +
          "and (for now) the role.",
      },
      RegisterInput: {
        type: "object",
        required: ["name", "email", "password", "confirmPassword"],
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100, example: "Elif Koç", description: "Trimmed; 2 to 100 characters" },
          email: { type: "string", format: "email", maxLength: 254, example: "elif.koc@example.com", description: "Trimmed and stored in lower case; one account per email" },
          password: { type: "string", format: "password", minLength: 8, example: "secret-pass1", description: "At least 8 characters with a letter and a number, at most 72 bytes. Stored only as a bcrypt hash" },
          confirmPassword: { type: "string", format: "password", example: "secret-pass1", description: "Must be the same as password" },
          graduationYear: { type: "integer", minimum: 1950, example: 2024, description: "Optional; from 1950 to next year. Form-data sends it as text, e.g. \"2024\"" },
          department: { type: "string", maxLength: 100, example: "Management Information Systems" },
          city: { type: "string", maxLength: 100, example: "Istanbul", description: "Stored with the dynamic fields (extra)" },
          captchaToken: { type: "string", description: "The Cloudflare Turnstile token; required when captcha is configured (otherwise 400 `captcha failed`)", example: "XXXX.DUMMY.TOKEN.XXXX" },
        },
        description:
          "Any other field (e.g. `role`, `id`, `password_hash`) is ignored: a new user is always a graduate.",
      },
      EmailInput: {
        type: "object",
        required: ["email"],
        properties: { email: { type: "string", format: "email", example: "elif.koc@example.com" } },
      },
      ForgotPasswordInput: {
        type: "object",
        required: ["email"],
        properties: {
          email: { type: "string", format: "email", example: "elif.koc@example.com" },
          captchaToken: {
            type: "string",
            description:
              "The Cloudflare Turnstile token from the captcha box. Required when the server has TURNSTILE_SECRET_KEY " +
              "(missing or refused → 400 `captcha failed`); ignored when captcha is not configured. With Cloudflare's " +
              "always-pass TEST secret, any value passes (e.g. `XXXX.DUMMY.TOKEN.XXXX`).",
            example: "XXXX.DUMMY.TOKEN.XXXX",
          },
        },
      },
      ResetPasswordInput: {
        type: "object",
        required: ["token", "password", "confirmPassword"],
        properties: {
          token: { type: "string", description: "The token from the reset link (43 characters)" },
          password: { type: "string", format: "password" },
          confirmPassword: { type: "string", format: "password" },
        },
      },
      Message: {
        type: "object",
        required: ["message"],
        properties: { message: { type: "string" } },
      },
      LoginInput: {
        type: "object",
        required: ["email", "password"],
        properties: {
          email: { type: "string", format: "email", example: "ayse.yilmaz1@ogr.iu.edu.tr" },
          password: { type: "string", format: "password", example: "your-dev-password1" },
          captchaToken: {
            type: "string",
            description:
              "The Cloudflare Turnstile token from the captcha box. Required when the server has TURNSTILE_SECRET_KEY " +
              "(missing or refused → 400 `captcha failed`); ignored when captcha is not configured. With Cloudflare's " +
              "always-pass TEST secret, any value passes (e.g. `XXXX.DUMMY.TOKEN.XXXX`).",
            example: "XXXX.DUMMY.TOKEN.XXXX",
          },
        },
      },
      Token: {
        type: "object",
        required: ["token"],
        properties: {
          token: {
            type: "string",
            description: "A JWT (HS256): header.payload.signature. Payload: sub (user id), role, iat, exp (1 day)",
          },
        },
      },
      Me: {
        type: "object",
        required: ["id", "name", "role"],
        properties: {
          id: { type: "integer", example: 1 },
          name: { type: "string", example: "Ayşe Yılmaz" },
          role: { type: "string", enum: ["graduate", "admin"], example: "graduate" },
          photoUrl: { type: "string", format: "uri", description: "Your profile photo; left out when there is none." },
        },
      },
      PhotoUpload: {
        type: "object",
        required: ["photo"],
        properties: {
          photo: { type: "string", format: "binary", description: "JPEG, PNG or WebP (checked by its bytes), at most 2 MB." },
        },
      },
      Photo: {
        type: "object",
        required: ["photoUrl"],
        properties: {
          photoUrl: {
            type: "string",
            format: "uri",
            nullable: true,
            description: "The new photo's address, or null after DELETE. Never Cloudinary's public id.",
            example: "https://res.cloudinary.com/demo/image/upload/v1/iu-alumni/avatars/abc123.jpg",
          },
        },
      },
      ProfilePatch: {
        type: "object",
        description: "Only the fields sent are changed. email, role, password and id are ignored.",
        properties: {
          name: { type: "string", minLength: 2, maxLength: 100, example: "Elif Koç" },
          department: { type: "string", maxLength: 100, example: "Management Information Systems" },
          city: { type: "string", maxLength: 100, example: "Istanbul" },
          graduationYear: { type: "integer", minimum: 1950, example: 2024, description: "Empty (\"\") clears it" },
        },
      },
      PasswordChange: {
        type: "object",
        required: ["currentPassword", "newPassword", "confirmPassword"],
        properties: {
          currentPassword: { type: "string", format: "password" },
          newPassword: { type: "string", format: "password", minLength: 8, description: "At least 8 characters with a letter and a number, at most 72 bytes" },
          confirmPassword: { type: "string", format: "password", description: "The same as newPassword" },
        },
      },
      Health: {
        type: "object",
        required: ["status", "database", "mail", "photos", "captcha", "version"],
        description:
          "The 200 answer of `GET /api/health`: the app and the database work. The services are " +
          "reported only (a `down` here does not make the answer 503).",
        properties: {
          status: { type: "string", enum: ["ok"], example: "ok" },
          database: { type: "string", enum: ["ok"], example: "ok" },
          mail: { type: "string", enum: ["ok", "down", "not configured"], example: "ok" },
          photos: { type: "string", enum: ["ok", "down", "not configured"], example: "ok" },
          captcha: { type: "string", enum: ["configured", "not configured"], example: "configured" },
          version: {
            type: "object",
            description: "The running version: `commit` is the first 7 characters of the commit id (Render's `RENDER_GIT_COMMIT`), or `dev` without one; `builtAt` is the build time.",
            properties: {
              commit: { type: "string", example: "abc1234" },
              builtAt: { type: "string", format: "date-time", example: "2026-12-09T10:00:00.000Z" },
            },
          },
        },
      },
      Forbidden: {
        type: "object",
        required: ["error"],
        description:
          "The 403 shape: a valid token, but this role or this record may not do it. " +
          "403 = I know who you are, and the answer is no.",
        properties: { error: { type: "string", enum: ["not allowed"], example: "not allowed" } },
      },
      Unauthorized: {
        type: "object",
        required: ["error"],
        description:
          "The 401 shapes: `login required` (no token, a broken or expired token, or a deleted user) " +
          "and `invalid email or password` (a failed `POST /api/login`). 401 = I don't know who you are.",
        properties: {
          error: { type: "string", enum: ["login required", "invalid email or password"], example: "login required" },
        },
      },
      ValidationFailed: {
        type: "object",
        required: ["error", "fields"],
        description:
          "The 400 shape that lists every broken field at once, with a message for each. Used by " +
          "`POST /api/register`; the other routes still answer `{ \"error\": \"<message>\" }` " +
          "until the (planned) validation middleware.",
        properties: {
          error: { type: "string", enum: ["validation failed"], example: "validation failed" },
          fields: {
            type: "object",
            additionalProperties: { type: "string" },
            example: { email: "Enter a valid email address, like name@example.com." },
          },
        },
      },
      UserInput: {
        type: "object",
        required: ["name"],
        properties: {
          name: { type: "string", example: "Ayman" },
          email: { type: "string", example: "ayman@example.com" },
          age: { type: "string", description: "A whole number (0 or more)", example: "22" },
          department: { type: "string", example: "MIS" },
        },
        additionalProperties: { type: "string" },
      },
      UserPatch: {
        type: "object",
        properties: {
          name: { type: "string", example: "Ayman" },
          email: { type: "string", example: "ayman@example.com" },
          age: { type: "string", description: "A whole number (0 or more)", example: "23" },
          department: { type: "string", example: "MIS" },
        },
        additionalProperties: { type: "string" },
      },
      ServerError: {
        type: "object",
        required: ["error"],
        description:
          "The 5xx shape of the JSON API (from the error handler middleware): 500 " +
          '`{ "error": "internal error" }` for any unexpected error, 503 ' +
          '`{ "error": "service unavailable", "reason": "…" }` when the database is not reachable. ' +
          "Never contains the error message, stack trace, SQL or file paths.",
        properties: {
          error: { type: "string", enum: ["internal error", "service unavailable"], example: "internal error" },
          reason: {
            type: "string",
            description: "Only on 503",
            example: "The database is not reachable. Try again later.",
          },
        },
      },
      NotFound: {
        type: "object",
        required: ["error", "reason"],
        description:
          "The one 404 shape of the JSON API. `reason` is a clear sentence about what is missing: " +
          "a resource (`No job posting with id 99999`) or a route (`No route matches GET /api/x`).",
        properties: {
          error: { type: "string", enum: ["not found"], example: "not found" },
          reason: { type: "string", example: "No job posting with id 99999" },
        },
      },
      Error: {
        type: "object",
        properties: { error: { type: "string" } },
      },
      Announcement: {
        type: "object",
        required: ["id", "title", "content", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", example: 1 },
          title: { type: "string", example: "Alumni reunion" },
          content: { type: "string", example: "Join us on campus on 12 June 2027." },
          author: { type: "string", example: "Alumni Office" },
          createdAt: { type: "string", format: "date-time", example: "2026-10-10T09:30:00.000Z" },
          updatedAt: { type: "string", format: "date-time", example: "2026-10-10T09:30:00.000Z" },
        },
      },
      AnnouncementInput: {
        type: "object",
        required: ["title", "content"],
        properties: {
          title: { type: "string", example: "Alumni reunion" },
          content: { type: "string", example: "Join us on campus on 12 June 2027." },
          author: { type: "string", example: "Alumni Office" },
        },
      },
      JobPosting: {
        type: "object",
        required: ["id", "title", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", example: 1 },
          title: { type: "string", example: "Junior Developer" },
          company: { type: "string", description: "Left out when empty", example: "Acme" },
          createdBy: {
            type: "integer",
            description: "The owner (the user who posted it). Left out when the posting has no owner",
            example: 3,
          },
          createdAt: { type: "string", format: "date-time", example: "2026-10-21T09:30:00.000Z" },
          updatedAt: { type: "string", format: "date-time", example: "2026-10-21T09:30:00.000Z" },
        },
      },
      JobPostingInput: {
        type: "object",
        required: ["title"],
        description: "Only title and company are read; the owner comes from the login, never from the body.",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 200, example: "Junior Developer" },
          company: { type: "string", maxLength: 200, example: "Acme" },
        },
      },
      JobPostingPatch: {
        type: "object",
        description: "Any subset of title and company.",
        properties: {
          title: { type: "string", minLength: 1, maxLength: 200, example: "Senior Developer" },
          company: { type: "string", maxLength: 200, example: "Acme Corp" },
        },
      },
      ApplicationStatus: {
        type: "string",
        enum: APPLICATION_STATUSES,
        description: "Where the application stands; a new application is `pending`",
        example: "pending",
      },
      Application: {
        type: "object",
        required: ["id", "userId", "jobPostingId", "status", "createdAt", "updatedAt"],
        properties: {
          id: { type: "integer", example: 1 },
          userId: { type: "integer", description: "The applicant (users.id)", example: 3 },
          jobPostingId: {
            type: "integer",
            description: "The job posting applied to (job_postings.id)",
            example: 1,
          },
          status: { $ref: "#/components/schemas/ApplicationStatus" },
          createdAt: { type: "string", format: "date-time", example: "2026-10-21T11:00:00.000Z" },
          updatedAt: { type: "string", format: "date-time", example: "2026-10-21T11:00:00.000Z" },
        },
      },
      ApplicationStatusPatch: {
        type: "object",
        required: ["status"],
        description: "Only status is read; userId, jobPostingId and id are ignored.",
        properties: {
          status: { $ref: "#/components/schemas/ApplicationStatus" },
        },
      },
      AnnouncementPatch: {
        type: "object",
        properties: {
          title: { type: "string", example: "Alumni reunion" },
          content: { type: "string", example: "Join us on campus on 12 June 2027." },
          author: { type: "string", example: "Alumni Office" },
        },
      },
    },
    // The "Authorize" button in Swagger UI: paste the token from POST /api/login
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "The token from `POST /api/login` (valid for 1 day). Paste it without the word Bearer.",
      },
    },
  },
};

// ---- Who may call each operation (ddd.md permissions; lib/auth/permissions.ts) ----------------
// Kept in ONE table and applied to the spec below: the lock (bearerAuth) and the 401 / 403 answers.
// It must match the access given to each route in app/api/**/route.ts.
type Who = "login" | "admin" | "adminNotSelf" | "graduate" | "own" | "owner" | "guestOrAdmin" | "postingOwner";
const WHO_TEXT: Record<Who, string> = {
  login: "Any logged-in user.",
  admin: "Admins only (a graduate gets 403).",
  adminNotSelf: "Admins only (a graduate gets 403) — and never your own account (403).",
  graduate: "Graduates only (an admin gets 403, an admin may not apply) — and never to your own job posting (403).",
  own: "Logged in — only your own record, or an admin (403 otherwise).",
  owner: "Logged in — only the posting's owner, or an admin (403 otherwise; a posting with no owner: admins only).",
  guestOrAdmin: "Guests and admins. A logged-in graduate gets 403 (sign up: guests and admins only).",
  postingOwner: "Logged in — an admin, or the owner of the job posting (403 otherwise; question 47).",
};
const WHO: Record<string, Record<string, Who>> = {
  "/api/users": { get: "login", post: "admin" },
  "/api/users/{id}": { get: "login", put: "own", patch: "own", delete: "adminNotSelf" },
  "/api/users/{id}/applications": { get: "own" },
  "/api/users/{id}/jobs": { post: "own" },
  "/api/jobs": { post: "login" },
  "/api/jobs/{id}": { patch: "owner", delete: "owner" },
  "/api/jobs/{id}/applications": { get: "postingOwner", post: "graduate" },
  "/api/applications": { get: "login" },
  "/api/applications/{id}": { get: "own", patch: "postingOwner", delete: "own" },
  "/api/announcements": { post: "admin" },
  "/api/announcements/{id}": { put: "admin", patch: "admin", delete: "admin" },
  "/api/me": { get: "login", patch: "login" },
  "/api/me/password": { put: "login" },
  "/api/me/photo": { post: "login", delete: "login" },
  "/api/users/{id}/photo": { post: "own", delete: "own" },
  "/api/me/applications": { get: "login" },
  "/api/me/jobs": { get: "login" },
  "/api/register": { post: "guestOrAdmin" },
};
const loginRequiredResponse = {
  description: "No valid token: none, broken, expired, or the user was deleted. 401 = I don't know who you are.",
  content: {
    "application/json": { schema: { $ref: "#/components/schemas/Unauthorized" }, example: { error: "login required" } },
  },
};
const notAllowedResponse = {
  description: "A valid token, but this role or record may not do it. 403 = I know who you are, and the answer is no.",
  content: {
    "application/json": { schema: { $ref: "#/components/schemas/Forbidden" }, example: { error: "not allowed" } },
  },
};
type Operation = { description?: string; security?: unknown; responses: Record<string, unknown> };
const paths = openApiSpec.paths as unknown as Record<string, Record<string, Operation>>;
for (const [path, methods] of Object.entries(WHO)) {
  for (const [method, who] of Object.entries(methods)) {
    const operation = paths[path]?.[method];
    if (!operation) throw new Error(`openapi.ts: no ${method.toUpperCase()} ${path} to mark`);
    operation.description = `**Who may call it:** ${WHO_TEXT[who]}\n\n${operation.description ?? ""}`;
    if (who !== "guestOrAdmin") {
      operation.security = [{ bearerAuth: [] }];
      operation.responses["401"] ??= loginRequiredResponse;
    }
    if (who !== "login") operation.responses["403"] = notAllowedResponse;
  }
}

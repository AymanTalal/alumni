// Register Controller for the JSON API side: POST /api/register (sign-up).
// Reads the body, calls the User Model (registerUser, where every rule lives) and turns its result
// into an HTTP answer. Unexpected errors (e.g. the database is down) are not caught here: the error
// handler middleware answers them (503 / 500).
// The body is never logged, and the answer never contains the password or its hash.

import { NextResponse } from "next/server";
import { canSignUp } from "@/lib/auth/permissions";
import { requestUser } from "@/lib/auth/requestUser";
import { notAllowed } from "@/lib/http/forbidden";
import { validationFailed } from "@/lib/http/validationFailed";
import * as UserModel from "@/lib/models/user";

const NOT_JSON_OR_FORM_DATA = "Request body must be JSON or form-data";

// Reads the body as a plain object, from JSON or form-data (like POST /api/jobs). Uploaded files
// are skipped. Returns null if the body is neither, or isn't a JSON object.
async function readBody(request: Request): Promise<UserModel.RegisterInput | null> {
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body: unknown = await request.json();
      return body !== null && typeof body === "object" && !Array.isArray(body)
        ? (body as UserModel.RegisterInput)
        : null;
    }
    const formData = await request.formData();
    const fields: UserModel.RegisterInput = {};
    for (const [key, value] of formData) {
      if (typeof value === "string") fields[key] = value;
    }
    return fields;
  } catch {
    return null; // not valid JSON, or not form-data (e.g. an empty or plain-text body)
  }
}

// POST /api/register: name, email, password, confirmPassword (required), department, city,
// graduationYear (optional). Any role, id or password_hash in the body is ignored: the new user is
// always a graduate.
//   201 + the new user (no password_hash)
//   400 { error: "validation failed", fields: { … } } — every broken field at once
//   400 { error: "Request body must be JSON or form-data" }
//   409 { error: "An account with this email already exists." }
//   403 { error: "not allowed" } — a logged-in graduate (sign up: guests and admins only)
export const register = async (request: Request) => {
  if (!canSignUp(requestUser(request))) return notAllowed();

  const body = await readBody(request);
  if (body === null) return NextResponse.json({ error: NOT_JSON_OR_FORM_DATA }, { status: 400 });

  const result = await UserModel.registerUser(body);
  if ("user" in result) return NextResponse.json(result.user, { status: 201 });
  if (result.error === "validation") return validationFailed(result.fields);
  return NextResponse.json({ error: result.message }, { status: 409 });
};

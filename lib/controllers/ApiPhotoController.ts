// Photo Controller for the JSON API: profile photos (the image service, Week 11).
//   POST   /api/me/photo           multipart/form-data, field "photo" → YOUR new photo
//   DELETE /api/me/photo           → remove YOUR photo (back to initials)
//   POST   /api/users/{id}/photo   the same for user {id}: yourself, or an admin for anyone (403 otherwise)
//   DELETE /api/users/{id}/photo
// Every route is LOGGED_IN (the auth middleware answers 401 first). The steps and rules are in
// ./photos.ts (who may, the file's real bytes, Cloudinary, replace-then-remove). The answer holds only
// photoUrl — never Cloudinary's public id, the key or anything else from Cloudinary.
//   200 { "photoUrl": "https://res.cloudinary.com/…" }   (DELETE: { "photoUrl": null })
//   400 { "error": "validation failed", "fields": { "photo": "Please choose a JPEG, PNG or WebP image up to 2 MB." } }
//   401 · 403 { "error": "not allowed" } · 404 (no such user)
//   503 { "error": "service unavailable", "reason": "Photo uploads are not configured." | "The photo could not be uploaded. Try again later." }

import { NextResponse } from "next/server";
import { requestUser } from "@/lib/auth/requestUser";
import { notAllowed } from "@/lib/http/forbidden";
import { notFound } from "@/lib/http/notFound";
import { serviceUnavailable } from "@/lib/http/serverError";
import { loginRequired } from "@/lib/http/unauthorized";
import { validationFailed } from "@/lib/http/validationFailed";
import { PHOTO_MAX_BYTES } from "@/lib/models/user";
import { changePhoto, PHOTO_MESSAGES, removePhoto } from "./photos";

type IdParams = { params: Promise<{ id: string }> };

const NOT_MULTIPART = 'Send the photo as multipart/form-data, in the field "photo"';
// Room for the multipart boundaries and part headers around a 2 MB file
const BODY_MAX_BYTES = PHOTO_MAX_BYTES + 64 * 1024;

const invalidPhoto = () => validationFailed({ photo: PHOTO_MESSAGES.invalid });

// The "photo" field of a multipart body: the file (checked by the User Model), or an answer to send
// back now. A body that says it is too big is refused before it is read.
async function readPhoto(request: Request): Promise<{ file: FormDataEntryValue | null } | { answer: NextResponse }> {
  if (!(request.headers.get("content-type") ?? "").includes("multipart/form-data")) {
    return { answer: NextResponse.json({ error: NOT_MULTIPART }, { status: 400 }) };
  }
  const length = Number(request.headers.get("content-length") ?? "0");
  if (length > BODY_MAX_BYTES) return { answer: invalidPhoto() };
  try {
    return { file: (await request.formData()).get("photo") };
  } catch {
    return { answer: NextResponse.json({ error: NOT_MULTIPART }, { status: 400 }) };
  }
}

async function upload(request: Request, userId: number) {
  const viewer = requestUser(request);
  if (!viewer) return loginRequired();
  const body = await readPhoto(request);
  if ("answer" in body) return body.answer;

  const result = await changePhoto(viewer, userId, body.file);
  if ("photoUrl" in result) return NextResponse.json({ photoUrl: result.photoUrl });
  switch (result.error) {
    case "invalid":
      return invalidPhoto();
    case "not-allowed":
      return notAllowed();
    case "not-found":
      return notFound(`No user with id ${userId}`);
    case "not-configured":
      return serviceUnavailable("Photo uploads are not configured.");
    case "upload-failed":
      return serviceUnavailable("The photo could not be uploaded. Try again later.");
  }
}

async function remove(request: Request, userId: number) {
  const viewer = requestUser(request);
  if (!viewer) return loginRequired();
  const result = await removePhoto(viewer, userId);
  if ("removed" in result) return NextResponse.json({ photoUrl: null });
  return result.error === "not-allowed" ? notAllowed() : notFound(`No user with id ${userId}`);
}

// /api/me/photo: always the logged-in user — never an id from the URL or the body
export const uploadMine = (request: Request) => upload(request, requestUser(request)?.id ?? 0);
export const removeMine = (request: Request) => remove(request, requestUser(request)?.id ?? 0);

// /api/users/{id}/photo (the 404 guard has already checked that the user exists)
export const uploadFor = async (request: Request, { params }: IdParams) => upload(request, Number((await params).id));
export const removeFor = async (request: Request, { params }: IdParams) => remove(request, Number((await params).id));

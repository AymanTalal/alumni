import * as ApiPhotoController from "@/lib/controllers/ApiPhotoController";
import { LOGGED_IN, withApiMiddleware } from "@/lib/middleware";

// POST   "/api/me/photo" → upload YOUR profile photo (multipart/form-data, field "photo") → 200 { photoUrl }
// DELETE "/api/me/photo" → remove YOUR photo (back to initials) → 200 { photoUrl: null }
// The account is ALWAYS the logged-in user (the token or the cookie) — never an id from the URL or
// the body. Rules (JPEG / PNG / WebP by the real bytes, at most 2 MB; the old photo is removed from
// Cloudinary after the new one is saved): lib/controllers/photos.ts.
// The API middleware line: the logger, the error handler, then the auth step (401 without a valid card).
export const POST = withApiMiddleware((request: Request) => ApiPhotoController.uploadMine(request), LOGGED_IN);
export const DELETE = withApiMiddleware((request: Request) => ApiPhotoController.removeMine(request), LOGGED_IN);

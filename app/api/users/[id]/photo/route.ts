import * as ApiPhotoController from "@/lib/controllers/ApiPhotoController";
import { LOGGED_IN, withExistingResource } from "@/lib/middleware";

// POST   "/api/users/:id/photo" → upload user {id}'s profile photo (multipart/form-data, field "photo")
// DELETE "/api/users/:id/photo" → remove user {id}'s photo
// Who may call it (lib/auth/permissions.ts, canChangePhoto): the user themself, or an admin for anyone;
// anyone else gets 403 { "error": "not allowed" } (checked in lib/controllers/photos.ts).
type Context = RouteContext<"/api/users/[id]/photo">;

// The API middleware line: the logger, the error handler, the auth step (401 for a guest), then the
// 404 guard ("No user with id …").
export const POST = withExistingResource("user", LOGGED_IN)((request: Request, context: Context) =>
  ApiPhotoController.uploadFor(request, context),
);
export const DELETE = withExistingResource("user", LOGGED_IN)((request: Request, context: Context) =>
  ApiPhotoController.removeFor(request, context),
);

// Profile photos — the shared steps behind every way to change one: /me/edit (MeController's page
// actions), POST / DELETE /api/me/photo and /api/users/{id}/photo (ApiPhotoController) and "Remove
// photo" in the admin panel. Like accountEmails.ts, it is the controller step that joins a Model and a
// service: the User Model checks the file and stores the address, the image service
// (lib/services/imageService.ts) is the only code that talks to Cloudinary. No HTTP or Next.js code.
//
// Order of a change (the rules: docs/services.md, docs/auth.md):
//   1. who: the user themself or an admin (canChangePhoto) — never trust the browser
//   2. uploads configured? (no CLOUDINARY_URL → a short note, nothing else changes)
//   3. the file: JPEG / PNG / WebP by its real bytes, at most 2 MB (UserModel.checkPhoto)
//   4. upload to Cloudinary, 5. save the new address, 6. THEN remove the old photo from Cloudinary
// (if the new one can't be saved, the old one stays and the new upload is removed again).

import { canChangePhoto } from "@/lib/auth/permissions";
import * as UserModel from "@/lib/models/user";
import type { Account } from "@/lib/models/user";
import * as imageService from "@/lib/services/imageService";

export const PHOTO_MESSAGES = {
  invalid: UserModel.PHOTO_ERROR,
  notConfigured: "Photo uploads aren't set up on this site yet, so your initials are shown instead.",
  uploadFailed: "We couldn't upload your photo. Please try again in a moment.",
} as const;

export type ChangePhotoResult =
  | { photoUrl: string }
  | { error: "not-allowed" | "not-found" | "not-configured" | "upload-failed" }
  | { error: "invalid"; message: string };

export type RemovePhotoResult = { removed: boolean } | { error: "not-allowed" | "not-found" };

// Whether the upload field is shown (the page shows a short note otherwise)
export const photoUploadsConfigured = imageService.uploadsConfigured;

// Removes a photo that is no longer used from Cloudinary. Its failure is only logged (by the
// service): the profile has already moved on, and a left-over file harms no one.
export async function forgetPhoto(publicId: string | null): Promise<void> {
  if (publicId) await imageService.remove(publicId);
}

// Uploads `file` as user `userId`'s new photo (replacing the old one) on behalf of `viewer`.
export async function changePhoto(viewer: Account | null, userId: number, file: unknown): Promise<ChangePhotoResult> {
  if (!canChangePhoto(viewer, userId)) return { error: "not-allowed" };
  if (!imageService.uploadsConfigured()) return { error: "not-configured" };

  const photo = await UserModel.checkPhoto(file);
  if ("error" in photo) return { error: "invalid", message: photo.error };

  const uploaded = await imageService.upload(photo);
  if ("reason" in uploaded) return { error: "upload-failed" };

  const saved = await UserModel.setPhoto(userId, uploaded);
  if (saved === "not-found") {
    await forgetPhoto(uploaded.publicId); // the account was deleted meanwhile
    return { error: "not-found" };
  }
  await forgetPhoto(saved.oldPublicId); // only AFTER the new one is saved
  console.log(`photo changed for user #${userId} by user #${viewer!.id}`);
  return { photoUrl: uploaded.url };
}

// Removes user `userId`'s photo (back to initials) on behalf of `viewer`. Works even when uploads
// are not configured (the address is cleared; Cloudinary is told when it can be).
export async function removePhoto(viewer: Account | null, userId: number): Promise<RemovePhotoResult> {
  if (!canChangePhoto(viewer, userId)) return { error: "not-allowed" };
  const cleared = await UserModel.clearPhoto(userId);
  if (cleared === "not-found") return { error: "not-found" };
  await forgetPhoto(cleared.oldPublicId);
  if (cleared.oldPublicId) console.log(`photo removed for user #${userId} by user #${viewer!.id}`);
  return { removed: cleared.oldPublicId !== null };
}

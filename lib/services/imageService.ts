// Image service — the third service of the service layer (docs/services.md): "photo in, address
// out". upload() sends a profile photo to Cloudinary and returns its public address (https://res.
// cloudinary.com/…) and its public id (Cloudinary's name for it, needed to remove it later). THIS file
// is the only code that reads CLOUDINARY_URL and the only code that talks to Cloudinary. Switching
// account is a .env change, 0 lines of code.
//
// Rules (the same as every service): a timeout (10 seconds: a photo is bigger than an email); a short
// RESULT instead of an exception; never logs the key, the secret, the signature or Cloudinary's own
// text (only the HTTP status); "not configured" when the key is missing — the app still works, people
// just keep their initials.
// Cloudinary's signed REST API with fetch (no package): each request carries a SHA-1 signature of its
// parameters made with the API secret, so the secret itself never leaves the server.
// What this file does NOT decide: which files are allowed (JPEG / PNG / WebP up to 2 MB — the User
// Model checks the bytes before calling upload) and who may change a photo (lib/auth/permissions.ts).
// No HTTP framework or Next.js code here.

import { createHash } from "node:crypto";

export const IMAGE_TIMEOUT_MS = 10_000;

// Every profile photo goes into this folder of the Cloudinary account
export const AVATAR_FOLDER = "iu-alumni/avatars";

// Done by Cloudinary while it stores the upload (an "incoming transformation"), so only the small
// square is kept: 400×400, cropped around the face (g_face; the centre if no face is found).
const AVATAR_TRANSFORMATION = "c_fill,g_face,h_400,w_400";

export type UploadResult = { url: string; publicId: string } | { reason: string };
export type RemoveResult = { removed: true } | { removed: false; reason: string };

type Config = { cloudName: string; apiKey: string; apiSecret: string };

// CLOUDINARY_URL = cloudinary://<api key>:<api secret>@<cloud name> (copied from the Cloudinary
// dashboard). Read at call time (a changed .env is picked up); null when missing, broken or the
// .env.example placeholder.
function config(): Config | null {
  const value = (process.env.CLOUDINARY_URL ?? "").trim();
  if (value === "" || value.includes("replace-with-")) return null;
  try {
    const url = new URL(value);
    const config = {
      cloudName: url.hostname,
      apiKey: decodeURIComponent(url.username),
      apiSecret: decodeURIComponent(url.password),
    };
    if (url.protocol !== "cloudinary:" || !config.cloudName || !config.apiKey || !config.apiSecret) return null;
    return config;
  } catch {
    return null;
  }
}

// Whether photos can be uploaded (the /me/edit page shows a short note instead of the file input)
export function uploadsConfigured(): boolean {
  return config() !== null;
}

// Cloudinary's request signature: the parameters sorted by name, "a=1&b=2", followed by the API
// secret, hashed with SHA-1 (hex)
function sign(params: Record<string, string>, apiSecret: string): string {
  const text = Object.keys(params)
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(text + apiSecret).digest("hex");
}

// One signed POST to Cloudinary's API; the answer's JSON, or a short reason. Never throws.
async function post(config: Config, action: "upload" | "destroy", params: Record<string, string>, file?: Blob): Promise<{ json: Record<string, unknown> } | { reason: string }> {
  const signed = { ...params, timestamp: String(Math.floor(Date.now() / 1000)) };
  const body = new FormData();
  for (const [key, value] of Object.entries(signed)) body.set(key, value);
  body.set("api_key", config.apiKey);
  body.set("signature", sign(signed, config.apiSecret));
  if (file) body.set("file", file);

  try {
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/image/${action}`, {
      method: "POST",
      body,
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) {
      // Only the status: Cloudinary's message can repeat what we sent
      console.error(`imageService: Cloudinary refused the ${action} (HTTP ${response.status})`);
      if (response.status === 401 || response.status === 403) return { reason: "Cloudinary refused the key" };
      return { reason: "Cloudinary refused the photo" };
    }
    return { json: (await response.json()) as Record<string, unknown> };
  } catch (error) {
    const name = (error as { name?: string })?.name ?? "Error";
    const timedOut = name === "TimeoutError";
    console.error(`imageService: the ${action} did not finish (${timedOut ? `no answer within ${IMAGE_TIMEOUT_MS / 1000} seconds` : name})`);
    return { reason: timedOut ? "Cloudinary didn't answer in time" : "could not reach Cloudinary" };
  }
}

// Uploads one photo (bytes already checked by the User Model) into AVATAR_FOLDER as a 400×400 square.
// → { url, publicId } or { reason }. Never throws.
export async function upload(photo: { bytes: Uint8Array; type: string }): Promise<UploadResult> {
  const settings = config();
  if (!settings) return { reason: "photo uploads are not configured" };

  const file = new Blob([photo.bytes as Uint8Array<ArrayBuffer>], { type: photo.type });
  const result = await post(settings, "upload", { folder: AVATAR_FOLDER, transformation: AVATAR_TRANSFORMATION }, file);
  if ("reason" in result) return result;

  const url = result.json.secure_url;
  const publicId = result.json.public_id;
  if (typeof url !== "string" || !url.startsWith("https://res.cloudinary.com/") || typeof publicId !== "string") {
    console.error("imageService: Cloudinary's answer had no photo address");
    return { reason: "Cloudinary's answer could not be read" };
  }
  return { url, publicId };
}

// Removes one photo from Cloudinary (after a new one replaced it, or "Remove photo"). Only photos in
// AVATAR_FOLDER: anything else in the account is never touched. Never throws; a failure is logged,
// and the caller goes on (the photo is already gone from the profile).
export async function remove(publicId: string): Promise<RemoveResult> {
  const settings = config();
  if (!settings) return { removed: false, reason: "photo uploads are not configured" };
  if (!publicId.startsWith(`${AVATAR_FOLDER}/`)) return { removed: false, reason: "not a profile photo" };

  // invalidate: Cloudinary's CDN forgets its copies too
  const result = await post(settings, "destroy", { public_id: publicId, invalidate: "true" });
  if ("reason" in result) return { removed: false, reason: result.reason };
  // "ok", or "not found" (already gone — the result we wanted anyway)
  if (result.json.result === "ok" || result.json.result === "not found") return { removed: true };
  console.error("imageService: Cloudinary did not remove the photo");
  return { removed: false, reason: "Cloudinary did not remove the photo" };
}

// ---- Health (GET /api/health reports it; it never turns the answer into 503) ----

export type ImagesCheck = "ok" | "down" | "not configured";

const CHECK_CACHE_MS = 30_000;
let checked: { at: number; result: ImagesCheck } | undefined;

// Can Cloudinary be reached with our key? Cloudinary's "ping" (sends nothing, stores nothing), with a
// 5-second timeout, kept for 30 seconds so a monitor asking often doesn't call Cloudinary each time.
// Never throws; logs only the HTTP status or "timeout".
export async function checkImages(): Promise<ImagesCheck> {
  const settings = config();
  if (!settings) return "not configured";
  if (checked && Date.now() - checked.at < CHECK_CACHE_MS) return checked.result;
  let result: ImagesCheck = "down";
  try {
    const auth = Buffer.from(`${settings.apiKey}:${settings.apiSecret}`).toString("base64");
    const response = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(settings.cloudName)}/ping`, {
      headers: { Authorization: `Basic ${auth}` },
      signal: AbortSignal.timeout(5_000),
      cache: "no-store",
    });
    if (response.ok) result = "ok";
    else console.error(`imageService: the Cloudinary check failed (HTTP ${response.status})`);
  } catch (error) {
    const name = (error as { name?: string })?.name ?? "Error";
    console.error(`imageService: the Cloudinary check failed (${name === "TimeoutError" ? "no answer within 5 seconds" : name})`);
  }
  checked = { at: Date.now(), result };
  return result;
}

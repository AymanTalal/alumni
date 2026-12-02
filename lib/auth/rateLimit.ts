// A simple in-memory limit: at most `limit` tries per key in `windowMs` (e.g. 3 "send the link
// again" per email per 15 minutes). The counts live in this server process's memory: they start
// again when the app restarts, and each app instance counts on its own — enough to stop someone
// filling an inbox (or our mail provider's free plan) by clicking a button again and again.
// A key is never logged.

type Bucket = Map<string, number[]>;
const buckets = new Map<string, Bucket>();

export type LimitResult = { allowed: true } | { allowed: false; retryMinutes: number };

// Counts one try for `key` in the named bucket, unless the limit is already reached
export function takeTry(bucketName: string, key: string, limit: number, windowMs: number): LimitResult {
  let bucket = buckets.get(bucketName);
  if (!bucket) buckets.set(bucketName, (bucket = new Map()));
  const now = Date.now();
  const recent = (bucket.get(key) ?? []).filter((time) => now - time < windowMs);
  if (recent.length >= limit) {
    bucket.set(key, recent);
    return { allowed: false, retryMinutes: Math.max(1, Math.ceil((recent[0] + windowMs - now) / 60_000)) };
  }
  recent.push(now);
  bucket.set(key, recent);
  return { allowed: true };
}

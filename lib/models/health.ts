// Health Model: "can the app reach its database?" for GET /api/health (Week 12: the deploy gate).
// One tiny query. A database that is stopped or doesn't answer within the pool's 5-second connection
// timeout makes it throw, and the error handler answers 503 — the health check fails, so a new
// version that can't reach its database never goes live. No HTTP or Next.js code here.

import { query } from "@/lib/db";

export async function checkDatabase(): Promise<"ok"> {
  await query("SELECT 1");
  return "ok";
}

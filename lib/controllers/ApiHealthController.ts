// Health Controller for the JSON API side: GET /api/health.
// Asks the mail service whether the mail server can be reached (checkMail) and builds the answer.
// This controller never talks to the mail company itself — only through lib/services/mailService.ts.
// checkMail never throws (a problem becomes a result), and its answer is kept for 30 seconds, so a
// monitor asking every few seconds doesn't open a mail connection each time.

import { NextResponse } from "next/server";
import { checkMail } from "@/lib/services/mailService";

// 200 { "status": "ok", "mail": "ok" }
//     { "status": "ok", "mail": "not configured" }   no MAIL_* keys: nothing to check, not a failure
// 503 { "status": "down", "mail": "down" }            the mail server can't be reached (no answer in
//                                                     5 seconds counts as down)
// The response never says why (no host, account or error text): the reason is logged on the server.
export const get = async () => {
  const mail = await checkMail();
  const down = mail.status === "down";
  return NextResponse.json({ status: down ? "down" : "ok", mail: mail.status }, { status: down ? 503 : 200 });
};

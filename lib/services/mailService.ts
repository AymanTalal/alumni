// Mail service — the first service of the service layer (README, "🔌 Our services"): our own small
// functions that talk to someone else's software. The rest of the code calls sendMail(), never the
// mail company; THIS file is the only code that reads the MAIL_* keys from .env and the only code
// that opens a connection to a mail server.
//
// Nothing about any provider is written here: the server, the port, the account and the sender all
// come from .env, so changing provider (a live sending service, a sandbox that catches every email,
// another company) is 0 lines of code — only .env changes:
//   MAIL_HOST   the SMTP server's name        MAIL_USER  the account name for that server
//   MAIL_PORT   its port                      MAIL_PASS  the account password (or token) for it
//   MAIL_FROM   the "from" address of our emails, e.g.  IU Alumni <no-reply@example.com>
// (APP_URL, our site's address, is not read here: the code that writes the link inside an email uses it.)
//
// The port decides the encryption, the way SMTP works:
//   465              the connection is encrypted from the first byte (TLS, "SMTPS")
//   587, 2525, 25…   the connection starts plain and is upgraded with STARTTLS — and it is REQUIRED:
//                    if the server can't upgrade, nothing is sent, so the password never travels in clear
//
// Rules for every service: a timeout (5 seconds, connection and sending together); a short, clear
// RESULT instead of an exception (a mail server being down must never crash a sign-up); the error is
// logged ONCE, without the password, the recipient or the provider's own text; "not configured" when
// the keys are missing. No HTTP or Next.js code here, and plain TypeScript (no enums) so that
// scripts/mail-test.mjs can run this file directly.

import { createTransport } from "nodemailer";

// ---- Results ---------------------------------------------------------------------------------

export type MailResult = { sent: true } | { sent: false; reason: string };

// What checkMail() reports (for /api/health): the connection works, is down, or there is nothing to check
export type MailCheck = { status: "ok" | "down" | "not configured"; reason?: string };

export const NOT_CONFIGURED = "mail is not configured (set MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASS and MAIL_FROM in .env)";

// No answer in this many milliseconds counts as "down" (connection and sending together)
export const MAIL_TIMEOUT_MS = 5000;

// ---- The keys, read ONLY here -------------------------------------------------------------------

type MailConfig = { host: string; port: number; user: string; pass: string; from: string };

// The settings from .env, or null when any is missing, the port isn't a port, or a value is still the
// placeholder from .env.example. Read at call time (not at import), so a changed .env is picked up.
function readConfig(): MailConfig | null {
  const env = process.env;
  const host = (env.MAIL_HOST ?? "").trim();
  const portText = (env.MAIL_PORT ?? "").trim();
  const user = (env.MAIL_USER ?? "").trim();
  const pass = env.MAIL_PASS ?? "";
  const from = (env.MAIL_FROM ?? "").trim();
  if (!host || !portText || !user || pass.trim() === "" || !from) return null;
  if ([host, user, pass, from].some((value) => value.includes("replace-with-"))) return null;
  if (!/^\d+$/.test(portText)) return null;
  const port = Number(portText);
  if (port < 1 || port > 65535) return null;
  return { host, port, user, pass, from };
}

// What the admin Mail page may show (/admin/mail): the server's name and the sender address — never
// MAIL_USER, MAIL_PASS or anything else. null when mail is not configured.
export function mailSettings(): { host: string; from: string } | null {
  const config = readConfig();
  return config ? { host: config.host, from: config.from } : null;
}

// A transport for one job: encrypted from the start on 465, STARTTLS (required) on every other port
function openTransport(config: MailConfig) {
  return createTransport({
    host: config.host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: config.port !== 465,
    auth: { user: config.user, pass: config.pass },
    connectionTimeout: MAIL_TIMEOUT_MS,
    greetingTimeout: MAIL_TIMEOUT_MS,
    socketTimeout: MAIL_TIMEOUT_MS,
    dnsTimeout: MAIL_TIMEOUT_MS,
  });
}

// ---- Timeout and errors -------------------------------------------------------------------------

// The library's own timeouts are per step, and add up; this is one hard limit for the whole job
async function withDeadline<T>(work: Promise<T>, onTimeout: () => void): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      onTimeout();
      reject(Object.assign(new Error("deadline"), { code: "DEADLINE" }));
    }, MAIL_TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, deadline]);
  } finally {
    clearTimeout(timer);
  }
}

type MailError = { code?: unknown; responseCode?: unknown; response?: unknown };

// A short, clear reason for the caller (our own words — never the provider's text)
function reasonFor(error: unknown): string {
  const code = String((error as MailError)?.code ?? "");
  if (["DEADLINE", "ETIMEDOUT", "ESOCKETTIMEDOUT", "ECONNECTIONTIMEOUT"].includes(code)) {
    return `the mail server did not answer within ${MAIL_TIMEOUT_MS / 1000} seconds`;
  }
  if (code === "EAUTH") return "the mail server refused the login (check MAIL_USER and MAIL_PASS)";
  if (["ECONNECTION", "ESOCKET", "ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "EAI_AGAIN", "EDNS", "EHOSTUNREACH", "ENETUNREACH"].includes(code)) {
    return "could not connect to the mail server (check MAIL_HOST and MAIL_PORT)";
  }
  if (code === "ETLS" || code === "ESTARTTLS") return "could not make the connection secure (TLS); check MAIL_PORT";
  if (code === "EENVELOPE") return "the mail server did not accept the recipient address";
  if (code === "EMESSAGE") return "the mail server did not accept the message";
  return "the mail could not be sent";
}

// One log line for the server's terminal: a label, the error code and the server's reply code, plus
// the first line of the server's reply with anything that looks like an address removed. Never the
// password, the recipient, the message or the error object itself.
function describe(error: unknown): string {
  const { code, responseCode, response } = (error ?? {}) as MailError;
  const parts = [typeof code === "string" ? code : "no code"];
  if (typeof responseCode === "number") parts.push(String(responseCode));
  const line = typeof response === "string" ? response.split("\n")[0].replace(/[^\s<>"']+@[^\s<>"']+/g, "<address>").slice(0, 160) : "";
  return line ? `${parts.join(", ")}: ${line}` : parts.join(", ");
}

// ---- sendMail ---------------------------------------------------------------------------------

// A plain address like name@example.com — no spaces, no line breaks (so nothing can be injected into
// the email's headers)
const ADDRESS = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/;

// Sends ONE email. `text` is the plain version and `html` the nicer one (both are sent; a mail
// program shows the one it prefers). Never throws: it returns { sent: true } or { sent: false, reason }.
export async function sendMail(to: string, subject: string, text: string, html: string): Promise<MailResult> {
  const config = readConfig();
  if (!config) return { sent: false, reason: NOT_CONFIGURED };
  if (!ADDRESS.test(to.trim())) return { sent: false, reason: "the recipient address is not valid" };

  const transport = openTransport(config);
  try {
    const info = await withDeadline(
      transport.sendMail({ from: config.from, to: to.trim(), subject: subject.replace(/[\r\n]+/g, " ").trim(), text, html }),
      () => transport.close(),
    );
    if (info.accepted.length === 0 || info.rejected.length > 0) {
      console.error("mailService: the mail server did not accept the recipient");
      return { sent: false, reason: "the mail server did not accept the recipient address" };
    }
    return { sent: true };
  } catch (error) {
    console.error(`mailService: could not send an email (${describe(error)})`);
    return { sent: false, reason: reasonFor(error) };
  } finally {
    transport.close();
  }
}

// ---- checkMail --------------------------------------------------------------------------------

// A health check must not open a mail connection on every request (a monitor may ask every few
// seconds): the answer is kept for this long
const CHECK_CACHE_MS = 30_000;
// …and a failing check is logged at most once a minute
const CHECK_LOG_EVERY_MS = 60_000;
let cached: { key: string; at: number; result: MailCheck } | undefined;
let lastLogged = 0;

// Opens a connection to the mail server, logs in, and closes it — sends nothing. Never throws.
export async function checkMail(): Promise<MailCheck> {
  const config = readConfig();
  if (!config) return { status: "not configured", reason: NOT_CONFIGURED };

  const key = [config.host, config.port, config.user, config.pass, config.from].join("\n");
  if (cached && cached.key === key && Date.now() - cached.at < CHECK_CACHE_MS) return cached.result;

  const transport = openTransport(config);
  let result: MailCheck;
  try {
    await withDeadline(transport.verify(), () => transport.close());
    result = { status: "ok" };
  } catch (error) {
    result = { status: "down", reason: reasonFor(error) };
    if (Date.now() - lastLogged > CHECK_LOG_EVERY_MS) {
      lastLogged = Date.now();
      console.error(`mailService: the mail check failed (${describe(error)})`);
    }
  } finally {
    transport.close();
  }
  cached = { key, at: Date.now(), result };
  return result;
}

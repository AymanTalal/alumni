// Test command for the mail service: sends ONE test email through sendMail() and prints the result.
//
//   npm run mail:test -- someone@example.com
//
// It goes through lib/services/mailService.ts — the same function the app will use — so it tests the
// real thing: the keys in .env (MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASS, MAIL_FROM), the port's
// encryption and the 5-second timeout. It prints "sent" or "not sent: <short reason>" and never
// prints a key, the password or the server's name. Exit code 0 when sent, 1 when not.
//
// Reads .env from the current folder if there is one; a variable that is already set in the
// environment wins (so MAIL_PASS=… npm run mail:test -- … tries another value without editing .env).
// Needs Node 22.18+ (it runs the TypeScript service directly), like the other scripts need Node 20.12+.

const to = process.argv[2];
if (!to || to.startsWith("-")) {
  console.error("✖ Usage: npm run mail:test -- someone@example.com");
  process.exit(1);
}

try {
  process.loadEnvFile(".env");
} catch {
  // no .env file: the keys may still be set in the environment (the service says if they aren't)
}

const { sendMail } = await import("../lib/services/mailService.ts");
// The same test email as the admin panel's "Send a test email" (/admin/mail)
const { TEST_EMAIL } = await import("../lib/services/testEmail.ts");
const { subject, text, html } = TEST_EMAIL;

const result = await sendMail(to, subject, text, html);
if (result.sent) {
  console.log("✔ sent");
  process.exit(0);
}
console.error(`✖ not sent: ${result.reason}`);
process.exit(1);

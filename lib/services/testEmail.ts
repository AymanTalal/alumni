// The test email of the mail service — ONE text, used by `npm run mail:test` (scripts/mail-test.mjs)
// and by the admin panel's "Send a test email" (/admin/mail), so both send exactly the same message.
// Plain TypeScript with no imports, so the script can run it directly.

export const TEST_EMAIL = {
  subject: "IU Alumni test email",
  text:
    "Hello from IU Alumni.\n\n" +
    "This is a test email. If you can read it, our mail service works.\n\n" +
    "Every IU graduate, one step away.\n" +
    "İstanbul Üniversitesi",
  html:
    "<p>Hello from <strong>IU Alumni</strong>.</p>" +
    "<p>This is a test email. If you can read it, our mail service works.</p>" +
    "<p>Every IU graduate, one step away.<br>İstanbul Üniversitesi</p>",
};

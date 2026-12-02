import { connection } from "next/server";
import { readRegisterNotice } from "@/lib/registerNotice";
import EmailLinkForm from "@/lib/views/auth/EmailLinkForm";
import { FormMessage } from "@/lib/views/ui/Field";
import { MailIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { resendVerificationAction } from "../../verify-email/actions";

// Route: "/register/done"  (file: app/register/done/page.tsx) — public
// Where the sign-up form goes after success (a 303 redirect without JavaScript). It says whether the
// verification email went out (lib/registerNotice.ts, a short-lived cookie set by registerAction):
//   sent     → "Check your inbox", and "Send the link again" (secondary) if it doesn't arrive
//   not sent → "We saved your account, but we couldn't send the link." and "Send the link again"
//              (the page's one primary button)
// Without the notice (e.g. opened later), the same form with an empty email field.

export const metadata = { title: "Verify your email" };

export default async function RegisterDonePage() {
  await connection();
  const notice = await readRegisterNotice();
  const failed = notice?.sent === false;

  return (
    <PageContainer width="narrow" overlap band={<PageBand width="narrow" overlap title="Welcome to IU Alumni" />}>
      <Panel title={failed ? "We couldn't send the link" : "Check your inbox"} icon={<MailIcon />}>
        <div className="flex flex-col gap-5">
          {failed ? (
            <FormMessage tone="error">We saved your account, but we couldn&apos;t send the link.</FormMessage>
          ) : (
            <p className="leading-relaxed text-ink">
              Your account is saved. We sent a link to {notice ? <strong className="break-all">{notice.email}</strong> : "your email"}.
              Open it to verify your email, then log in. The link is valid for 24 hours.
            </p>
          )}
          <p className="text-sm text-muted">{failed ? "Please try again in a moment." : "Didn't get it? Check your spam folder, or send it again."}</p>
          <EmailLinkForm
            action={resendVerificationAction}
            buttonLabel="Send the link again"
            defaultEmail={notice?.email}
            primary={failed}
          />
        </div>
      </Panel>
    </PageContainer>
  );
}

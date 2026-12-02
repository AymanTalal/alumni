import { connection } from "next/server";
import * as AccountEmailController from "@/lib/controllers/AccountEmailController";
import EmailLinkForm from "@/lib/views/auth/EmailLinkForm";
import { ButtonLink } from "@/lib/views/ui/Button";
import { FormMessage } from "@/lib/views/ui/Field";
import { CheckIcon, MailIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { resendVerificationAction } from "./actions";

// Route: "/verify-email?token=…"  (file: app/verify-email/page.tsx) — public; the link in the
// verification email. A valid token verifies the email and is used up (AccountEmailController →
// accountEmails.ts → lib/auth/emailTokens.ts): "Your email is verified. You can log in now." with
// a Log in button. An invalid, used or expired link says which, with a "Send a new link" form.

export const metadata = { title: "Verify your email" };

export default async function VerifyEmailPage({ searchParams }: PageProps<"/verify-email">) {
  await connection(); // every visit checks the link again
  const { token } = await searchParams;
  const result = await AccountEmailController.verifyEmail(token);

  return (
    <PageContainer width="narrow" overlap band={<PageBand width="narrow" overlap title="Verify your email" />}>
      {"verified" in result ? (
        <Panel title="Your email is verified" icon={<CheckIcon />}>
          <p className="leading-relaxed text-ink">Your email is verified. You can log in now.</p>
          <div className="mt-5">
            <ButtonLink href="/login">Log in</ButtonLink>
          </div>
        </Panel>
      ) : (
        <Panel title="This link doesn't work" icon={<MailIcon />}>
          <div className="flex flex-col gap-5">
            <FormMessage tone="error">{"problem" in result ? result.problem : result.error}</FormMessage>
            <p className="text-sm leading-relaxed text-muted">
              Enter the email you signed up with, and we&apos;ll send a new link. If your email is already verified,
              you can simply log in.
            </p>
            <EmailLinkForm action={resendVerificationAction} buttonLabel="Send a new link" />
          </div>
        </Panel>
      )}
    </PageContainer>
  );
}

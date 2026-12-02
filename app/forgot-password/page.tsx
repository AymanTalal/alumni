import EmailLinkForm from "@/lib/views/auth/EmailLinkForm";
import { MailIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { forgotPasswordAction } from "./actions";

// Route: "/forgot-password"  (file: app/forgot-password/page.tsx) — public; "Forgot your password?"
// on /login. One email field. The answer is ALWAYS "If an account exists for this email, we sent a
// link." (forgotPasswordAction), so the page never tells who has an account. The email links to
// /reset-password?token=… (valid 1 hour).

export const metadata = { title: "Forgot your password?" };

export default function ForgotPasswordPage() {
  return (
    <PageContainer
      width="narrow"
      overlap
      band={
        <PageBand
          width="narrow"
          overlap
          back={{ href: "/login", label: "Log in" }}
          title="Forgot your password?"
          description="We'll email you a link to choose a new one."
        />
      }
    >
      <Panel title="Your email" icon={<MailIcon />}>
        <EmailLinkForm action={forgotPasswordAction} buttonLabel="Send me a link" captcha />
      </Panel>
    </PageContainer>
  );
}

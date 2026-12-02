import LoginForm from "@/lib/views/auth/LoginForm";
import { UserIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { resendVerificationAction } from "../verify-email/actions";
import { loginAction } from "./actions";

// Route: "/login"  (file: app/login/page.tsx) — public
// GET → Page: the band, then LoginForm (email, password, one primary button "Log in") in one Panel
// (DESIGN.md §9, Forms). Submitting runs loginAction (./actions.ts) → AuthController.login, which
// sets the login cookie and goes to ?next= (only a safe path on this site) or home, or shows
// "The email or password is not correct." and keeps the email.

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next } = await searchParams;

  return (
    <PageContainer
      width="narrow"
      overlap
      band={
        <PageBand
          width="narrow"
          overlap
          back={{ href: "/", label: "Home" }}
          title="Log in"
          description="Welcome back to IU Alumni."
        />
      }
    >
      <Panel title="Your account" icon={<UserIcon />}>
        <LoginForm action={loginAction} resendAction={resendVerificationAction} next={typeof next === "string" ? next : undefined} />
      </Panel>
    </PageContainer>
  );
}

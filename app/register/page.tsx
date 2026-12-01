import { connection } from "next/server";
import { canSignUp } from "@/lib/auth/permissions";
import { allowOnly, currentViewer } from "@/lib/middleware/auth";
import { maxGraduationYear } from "@/lib/controllers/RegisterController";
import { UserIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import RegisterForm from "@/lib/views/register/RegisterForm";
import { registerAction } from "./actions";

// Route: "/register"  (file: app/register/page.tsx) — public: anyone can sign up
// GET → Page: the band, then RegisterForm in one Panel (DESIGN.md §9, Forms). Submitting the form
// runs registerAction (./actions.ts) → RegisterController.register → the User Model (registerUser),
// which shows each error next to its field, or goes to /register/done on success.

export const metadata = { title: "Create an account" };

export default async function RegisterPage() {
  // Render on every request, so the latest allowed graduation year follows the calendar
  await connection();
  // Sign up: guests and admins — a logged-in graduate sees the 403 page (lib/auth/permissions.ts)
  const viewer = await currentViewer();
  if (viewer) allowOnly(canSignUp(viewer));

  return (
    <PageContainer
      width="narrow"
      overlap
      band={
        <PageBand
          width="narrow"
          overlap
          back={{ href: "/", label: "Home" }}
          title="Create an account"
          description="Join the IU graduates' network. It takes a minute."
        />
      }
    >
      <Panel title="Your details" icon={<UserIcon />}>
        <RegisterForm action={registerAction} maxYear={maxGraduationYear()} />
      </Panel>
    </PageContainer>
  );
}

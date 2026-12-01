import { ButtonLink } from "@/lib/views/ui/Button";
import { CheckIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";

// Route: "/register/done"  (file: app/register/done/page.tsx) — public
// Where the sign-up form goes after success (a 303 redirect without JavaScript): it confirms the
// account, and its one primary button goes to /login. It shows no data.

export const metadata = { title: "Your account is ready" };

export default function RegisterDonePage() {
  return (
    <PageContainer
      width="narrow"
      overlap
      band={<PageBand width="narrow" overlap title="Welcome to IU Alumni" />}
    >
      <Panel title="Your account is ready" icon={<CheckIcon />}>
        <p className="leading-relaxed text-ink">Your account is ready. You can log in now.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/login">Log in</ButtonLink>
          <ButtonLink href="/" variant="secondary">
            Go to the home page
          </ButtonLink>
        </div>
      </Panel>
    </PageContainer>
  );
}

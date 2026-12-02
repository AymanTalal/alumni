import { connection } from "next/server";
import * as AccountEmailController from "@/lib/controllers/AccountEmailController";
import ResetPasswordForm from "@/lib/views/auth/ResetPasswordForm";
import { ButtonLink } from "@/lib/views/ui/Button";
import { FormMessage } from "@/lib/views/ui/Field";
import { UserIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { resetPasswordAction } from "./actions";

// Route: "/reset-password?token=…"  (file: app/reset-password/page.tsx) — public; the link in the
// reset email. A good link shows "Choose a new password" (ResetPasswordForm → resetPasswordAction);
// an invalid, used or expired link says which, with a link to ask for a new one. Looking at the page
// doesn't use the link — only saving the new password does.

export const metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage({ searchParams }: PageProps<"/reset-password">) {
  await connection();
  const { token } = await searchParams;
  const check = await AccountEmailController.checkResetLink(token);

  return (
    <PageContainer width="narrow" overlap band={<PageBand width="narrow" overlap title="Choose a new password" />}>
      <Panel title={"ok" in check ? "Your new password" : "This link doesn't work"} icon={<UserIcon />}>
        {"ok" in check ? (
          <ResetPasswordForm token={token as string} action={resetPasswordAction} />
        ) : (
          <div className="flex flex-col gap-5">
            <FormMessage tone="error">{"problem" in check ? check.problem : check.error}</FormMessage>
            <div>
              <ButtonLink href="/forgot-password">Ask for a new link</ButtonLink>
            </div>
          </div>
        )}
      </Panel>
    </PageContainer>
  );
}

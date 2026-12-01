import { connection } from "next/server";
import { notFound } from "next/navigation";
import * as MeController from "@/lib/controllers/MeController";
import { maxGraduationYear } from "@/lib/controllers/RegisterController";
import { requireLogin } from "@/lib/middleware/auth";
import ProfileEditForm from "@/lib/views/me/ProfileEditForm";
import { UserIcon } from "@/lib/views/ui/icons";
import PageBand from "@/lib/views/ui/PageBand";
import PageContainer from "@/lib/views/ui/PageContainer";
import Panel from "@/lib/views/ui/Panel";
import { updateProfileAction } from "../actions";

// Route: "/me/edit" — edit MY profile (name, department, city, graduation year; not the email, not the
// role). Logged in only (a guest → /login?next=/me/edit); always the logged-in user's own record.

export const metadata = { title: "Edit my profile" };

export default async function EditMyProfilePage() {
  await connection();
  const viewer = await requireLogin("/me/edit");
  const user = await MeController.profile(viewer);
  if (!user) notFound();
  const city = typeof user.city === "string" ? user.city : undefined;

  return (
    <PageContainer
      width="narrow"
      overlap
      band={<PageBand width="narrow" overlap back={{ href: "/me", label: "My profile" }} title="Edit my profile" description="Change your name, department, city or graduation year." />}
    >
      <Panel title="Your details" icon={<UserIcon />}>
        <ProfileEditForm
          initial={{ name: user.name, email: user.email, department: user.department, city, graduationYear: user.graduationYear }}
          maxYear={maxGraduationYear()}
          action={updateProfileAction}
        />
      </Panel>
    </PageContainer>
  );
}

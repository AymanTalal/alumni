import type { User } from "@/lib/models/user";
import Avatar from "../ui/Avatar";
import { ButtonLink } from "../ui/Button";
import Chip from "../ui/Chip";
import DetailHeader from "../ui/DetailHeader";
import { BuildingIcon, CalendarIcon, MapPinIcon, UserIcon } from "../ui/icons";

// View: "My profile" on /me — my own details in the shared header card: name, email, department,
// city, graduation year (and my role, which only an admin can change), with Edit (secondary: the
// page's one primary button is "Change password" below). Missing values say "Not given". Markup only.

export default function ProfileView({ user, role }: { user: User; role: "graduate" | "admin" }) {
  const city = typeof user.city === "string" && user.city.trim() !== "" ? user.city : undefined;
  return (
    <DetailHeader
      media={<Avatar name={user.name} size="xl" photoUrl={user.photoUrl} />}
      title={user.name}
      subtitle={user.email ? <span className="break-all">{user.email}</span> : "Email: Not given"}
      chips={
        <>
          <Chip tone="primary" icon={<UserIcon size={14} />}>{role === "admin" ? "Admin" : "Graduate"}</Chip>
          <Chip icon={<BuildingIcon size={14} />}>{user.department ? user.department : "Department: Not given"}</Chip>
          <Chip icon={<MapPinIcon size={14} />}>{city ?? "City: Not given"}</Chip>
          <Chip icon={<CalendarIcon size={14} />}>
            {user.graduationYear !== undefined ? `Graduation year ${user.graduationYear}` : "Graduation year: Not given"}
          </Chip>
        </>
      }
      actions={
        <ButtonLink href="/me/edit" variant="secondary">
          Edit my profile
        </ButtonLink>
      }
    />
  );
}

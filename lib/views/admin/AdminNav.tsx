import { ADMIN_TABS } from "@/lib/navigation";
import SubNav from "../ui/SubNav";

// View: the admin panel's sub-navigation — the shared SubNav with the admin tabs from lib/navigation.ts.
// Who may see the panel is checked by each page (requireAdmin), never by this menu.
export default function AdminNav() {
  return <SubNav tabs={ADMIN_TABS} label="Admin" />;
}

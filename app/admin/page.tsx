import { connection } from "next/server";
import * as AdminController from "@/lib/controllers/AdminController";
import { requireAdmin } from "@/lib/middleware/auth";
import AdminOverviewView from "@/lib/views/admin/AdminOverviewView";
import AdminShell from "@/lib/views/admin/AdminShell";

// Route: "/admin" (file: app/admin/page.tsx) — the admin panel's overview. ADMIN ONLY: a guest goes to
// /login?next=/admin, a logged-in graduate gets the 403 page (requireAdmin, lib/middleware/auth.ts).
// The counts and the newest items come from AdminController.overview (read-only, through the Models).

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  await connection(); // always the current numbers
  await requireAdmin("/admin");
  const { counts, newest } = await AdminController.overview();

  return (
    <AdminShell title="Admin panel" description="Manage people, job postings, applications and announcements.">
      <AdminOverviewView counts={counts} newest={newest} />
    </AdminShell>
  );
}

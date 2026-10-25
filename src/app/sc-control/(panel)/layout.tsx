import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/shell";
import { cached } from "@/lib/cache";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";

export const metadata: Metadata = { title: { default: "Admin", template: "%s · Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Sidebar badge counts, cached for 30 seconds so navigating the admin stays instant. */
const badgeCounts = cached(
  async () => {
    const [{ count: pendingComments }, { count: newInquiries }] = await Promise.all([
      db().from("comments").select("id", { count: "exact", head: true }).eq("status", "pending"),
      db().from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
    ]);
    return { pendingComments, newInquiries };
  },
  "admin:badges",
  30,
);

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const [admin, { pendingComments, newInquiries }] = await Promise.all([requireAdmin(), badgeCounts()]);
  return (
    <AdminShell admin={{ email: admin.email, name: admin.name, role: admin.role }} badges={{ comments: pendingComments ?? 0, inquiries: newInquiries ?? 0 }}>
      {children}
    </AdminShell>
  );
}

import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";
import { RedirectManager, type Redirect } from "./redirect-manager";

export const metadata = { title: "Redirects" };

export default async function RedirectsPage() {
  const { data } = await db().from("redirects").select("id, from_path, to_path, status_code, hits, created_at").order("created_at", { ascending: false }).limit(500);
  return (
    <>
      <AdminHeader title="Redirects" description="Send visitors from an old link to a new one. Redirects are created automatically when you change a published story's URL." />
      <RedirectManager items={(data ?? []) as Redirect[]} />
    </>
  );
}

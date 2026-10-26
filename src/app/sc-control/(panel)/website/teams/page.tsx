import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Teams" };

export default async function TeamsAdminPage() {
  const [{ data }, counts] = await Promise.all([
    db().from("teams").select("*, logo:media(id, url, alt, width, height, provider)").order("name"),
    linkCounts("article_teams", "team_id"),
  ]);
  return (
    <>
      <AdminHeader title="Teams" description="The Teams page groups teams into International, Franchises and Domestic." />
      <EntityManager
        kind="teams"
        singular="Team"
        publicPrefix="/team/"
        counts={counts}
        items={data ?? []}
        fields={[
          { name: "kind", label: "Type", type: "select", options: [{ value: "international", label: "International" }, { value: "franchise", label: "Franchise (IPL, WPL…)" }, { value: "domestic", label: "Domestic" }] },
          { name: "short_name", label: "Short name", type: "text", hint: "e.g. CSK, IND" },
          { name: "logo_id", label: "Logo", type: "media", mediaKey: "logo" },
          { name: "description", label: "Description", type: "textarea" },
        ]}
      />
    </>
  );
}

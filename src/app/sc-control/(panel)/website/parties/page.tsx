import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Parties" };

/** Parties are tags in the "party" group: they appear under Browse → Parties and as a field on Politics stories. */
export default async function Page() {
  const [{ data, error }, counts] = await Promise.all([
    db().from("tags").select("id, name, slug").eq("tag_group", "party").order("name"),
    linkCounts("article_tags", "tag_id"),
  ]);
  return (
    <>
      <AdminHeader title="Parties" description="Shown on the site under Browse → Parties. Add them here or while writing a Politics story." />
      {error ? (
        <p className="rounded-2xl bg-warning/10 p-4 text-sm">Run the navigation SQL in Supabase first (it adds tag groups).</p>
      ) : (
        <EntityManager kind="tags" singular="Party" publicPrefix="/tag/" counts={counts} items={data ?? []} fields={[]} fixed={{ tag_group: "party" }} />
      )}
    </>
  );
}

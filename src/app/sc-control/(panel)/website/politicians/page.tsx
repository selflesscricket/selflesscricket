import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Politicians" };

/** Politicians are tags in the "politician" group: they appear under Browse → Politicians and as a field on Politics stories. */
export default async function Page() {
  const [{ data, error }, counts] = await Promise.all([
    db().from("tags").select("id, name, slug").eq("tag_group", "politician").order("name"),
    linkCounts("article_tags", "tag_id"),
  ]);
  return (
    <>
      <AdminHeader title="Politicians" description="Shown on the site under Browse → Politicians. Add them here or while writing a Politics story." />
      {error ? (
        <p className="rounded-2xl bg-warning/10 p-4 text-sm">Run the navigation SQL in Supabase first (it adds tag groups).</p>
      ) : (
        <EntityManager kind="tags" singular="Politician" publicPrefix="/tag/" counts={counts} items={data ?? []} fields={[]} fixed={{ tag_group: "politician" }} />
      )}
    </>
  );
}

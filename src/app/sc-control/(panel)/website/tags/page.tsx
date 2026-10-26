import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Tags" };

export default async function TagsAdminPage() {
  const [{ data }, counts] = await Promise.all([db().from("tags").select("id, name, slug").order("name"), linkCounts("article_tags", "tag_id")]);
  return (
    <>
      <AdminHeader title="Tags" description="Tags are created as you write. Rename (update) or remove them here: stories using a tag show the change." />
      <EntityManager kind="tags" singular="Tag" publicPrefix="/tag/" counts={counts} items={data ?? []} fields={[]} />
    </>
  );
}

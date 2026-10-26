import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Tags" };

export default async function TagsAdminPage() {
  const [withGroup, counts] = await Promise.all([db().from("tags").select("id, name, slug, tag_group").order("name"), linkCounts("article_tags", "tag_id")]);
  // Before the tag-group migration runs there is no tag_group column: fall back to plain tags.
  const data = withGroup.error ? (await db().from("tags").select("id, name, slug").order("name")).data : withGroup.data;
  const items = ((data ?? []) as { id: string; name: string; slug: string; tag_group?: string | null }[]).map((t) => ({ ...t, tag_group: t.tag_group ?? "" }));
  return (
    <>
      <AdminHeader
        title="Tags"
        description="Tags are created as you write. Rename (update) or remove them here; stories using a tag show the change. Set a group to list a tag under Browse → Politicians, Parties or Region."
      />
      <EntityManager
        kind="tags"
        singular="Tag"
        publicPrefix="/tag/"
        counts={counts}
        items={items}
        fields={[
          {
            name: "tag_group",
            label: "Group",
            type: "select",
            hint: "Politicians, Parties and Region appear in the site's Browse menu.",
            options: [
              { value: "", label: "Plain tag" },
              { value: "politician", label: "Politician" },
              { value: "party", label: "Party" },
              { value: "region", label: "Region" },
            ],
          },
        ]}
      />
    </>
  );
}

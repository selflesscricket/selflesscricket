import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Tags" };

export default async function TagsAdminPage() {
  const { data } = await db().from("tags").select("id, name, slug").order("name");
  return (
    <>
      <AdminHeader title="Tags" description="Tags are created as you write. Rename or remove them here." />
      <EntityManager kind="tags" singular="Tag" publicPrefix="/tag/" items={data ?? []} fields={[]} />
    </>
  );
}

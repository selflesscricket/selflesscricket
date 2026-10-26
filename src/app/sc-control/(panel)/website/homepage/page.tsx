import { AdminHeader } from "@/components/admin/ui";
import { articlesByIds } from "@/features/articles/queries";
import { homepageSectionsUncached, SECTION_KINDS } from "@/features/homepage/queries";
import { db } from "@/lib/supabase/server";
import { HomepageEditor } from "./homepage-editor";

export const metadata = { title: "Homepage" };

export default async function HomepageAdminPage() {
  const [sections, { data: cats }] = await Promise.all([homepageSectionsUncached(true), db().from("categories").select("id, name").order("sort_order")]);
  const pickIds = [...new Set(sections.flatMap((s) => s.picks.map((p) => p.article_id)))];
  const picked = await articlesByIds(pickIds);
  return (
    <>
      <AdminHeader title="Homepage" description="Arrange the homepage from top to bottom. Changes go live when you save." />
      <HomepageEditor
        initial={sections.map((s) => ({ id: s.id, kind: s.kind, title: s.title, category_id: s.category?.id ?? null, item_limit: s.item_limit, visible: s.visible, picks: s.picks.map((p) => p.article_id) }))}
        titles={Object.fromEntries(picked.map((a) => [a.id, a.title]))}
        categories={(cats ?? []) as { id: string; name: string }[]}
        kinds={SECTION_KINDS}
      />
    </>
  );
}

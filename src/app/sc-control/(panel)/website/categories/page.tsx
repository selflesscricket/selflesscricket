import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";
import { ARTICLE_TYPE_LABELS, ARTICLE_TYPES } from "@/lib/article-types";

export const metadata = { title: "Categories" };

export default async function CategoriesAdminPage() {
  const { data } = await db().from("categories").select("*").order("sort_order").order("name");
  const rows = (data ?? []) as { id: string; name: string; slug: string }[];
  const counts = Object.fromEntries(
    await Promise.all(
      rows.map(async (c) => [c.id, (await db().from("article_categories").select("article_id", { count: "exact", head: true }).eq("category_id", c.id)).count ?? 0] as const),
    ),
  );
  return (
    <>
      <AdminHeader title="Categories" description="Each category is Cricket or Politics. The order here is the order on the site. Categories marked Hidden are old ones kept so their old links still redirect; they have no stories." />
      <EntityManager
        kind="categories"
        singular="Category"
        publicPrefix="/category/"
        sortable
        counts={counts}
        items={rows}
        fields={[
          {
            name: "article_type",
            label: "Section",
            type: "select",
            hint: "Cricket categories appear in the Categories menu; Politics categories on the Politics page.",
            options: ARTICLE_TYPES.map((t) => ({ value: t, label: ARTICLE_TYPE_LABELS[t] })),
          },
          { name: "description", label: "Description", type: "textarea", hint: "Shown at the top of the category page." },
          { name: "seo_title", label: "Search title (optional)", type: "text" },
          { name: "seo_description", label: "Search description (optional)", type: "textarea" },
          { name: "active", label: "Show on the website", type: "checkbox" },
        ]}
      />
    </>
  );
}

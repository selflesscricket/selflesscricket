import Link from "next/link";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { activeCategories } from "@/features/taxonomy/queries";
import { FOOTER_COLUMNS, MENUS } from "@/lib/navigation";

export const metadata = { title: "Menus & links" };

/**
 * The header and footer menus are fixed by design (src/lib/navigation.ts). This page shows them and where each
 * item points; category items appear on the site only while their category exists and is shown.
 */
export default async function MenusPage() {
  const live = new Set((await activeCategories().catch(() => [])).map((c) => c.slug));
  return (
    <>
      <AdminHeader
        title="Menus & links"
        description="The site's menus. Category names and order are managed in Website → Categories; Politicians, Parties and Region come from tags (Website → Tags)."
      />
      <div className="grid gap-5 lg:grid-cols-3">
        {MENUS.map((m) => (
          <Panel key={m.id} title={`${m.label} menu`}>
            <ul className="space-y-1.5 text-sm">
              {m.items.map((i) => {
                const href = "href" in i ? i.href : `/category/${i.slug}`;
                const missing = "slug" in i && !live.has(i.slug);
                return (
                  <li key={href} className="flex items-center justify-between gap-2">
                    <span className="font-medium">{i.label}</span>
                    {missing ? (
                      <span className="text-xs text-warning" title="This category doesn't exist yet or is hidden, so the item isn't shown">Not shown</span>
                    ) : (
                      <Link href={href} target="_blank" className="truncate text-xs text-brand-text hover:underline">{href}</Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
        {FOOTER_COLUMNS.map((c) => (
          <Panel key={c.title} title={`Footer: ${c.title}`}>
            <ul className="space-y-1.5 text-sm">
              {c.links.map((l) => (
                <li key={l.href} className="flex items-center justify-between gap-2">
                  <span className="font-medium">{l.label}</span>
                  <Link href={l.href} target="_blank" className="truncate text-xs text-brand-text hover:underline">{l.href}</Link>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </div>
      <p className="mt-5 text-sm text-muted">
        Terms of Use and Copyright text: Website → Page text. Header also shows Home, About and Contact.
      </p>
    </>
  );
}

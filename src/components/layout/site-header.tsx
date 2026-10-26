import { socialLinks } from "@/components/branding/social-icons";
import type { Settings } from "@/features/settings/queries";
import { activeCategories, categoriesOfType } from "@/features/taxonomy/queries";
import { resolveMenus } from "@/lib/navigation";
import { SiteNav } from "./site-nav";

export async function SiteHeader({ social }: { social: Settings["social"] }) {
  const all = await activeCategories().catch(() => []);
  return (
    <SiteNav
      menus={resolveMenus(all.map((c) => c.slug))}
      // Search suggestions list both Cricket and Politics categories.
      categories={[...categoriesOfType(all, "cricket"), ...categoriesOfType(all, "politics")].map((c) => ({ href: `/category/${c.slug}`, label: c.name, type: c.article_type ?? "cricket" }))}
      socials={socialLinks(social).map((s) => ({ href: s.href, label: s.label, key: s.key }))}
    />
  );
}

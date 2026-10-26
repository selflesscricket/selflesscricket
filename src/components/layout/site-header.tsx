import { socialLinks } from "@/components/branding/social-icons";
import type { Settings } from "@/features/settings/queries";
import { activeCategories, categoriesOfType } from "@/features/taxonomy/queries";
import { SiteNav } from "./site-nav";

export async function SiteHeader({ social, navigation }: { social: Settings["social"]; navigation: Settings["navigation"] }) {
  // The Categories menu lists Cricket categories; Politics has its own link.
  const categories = categoriesOfType(await activeCategories().catch(() => []), "cricket");
  return (
    <SiteNav
      categories={categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name }))}
      socials={socialLinks(social).map((s) => ({ href: s.href, label: s.label, key: s.key }))}
      browse={navigation.browse}
      headerLinks={navigation.headerLinks}
    />
  );
}

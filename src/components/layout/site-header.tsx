import { socialLinks } from "@/components/branding/social-icons";
import type { Settings } from "@/features/settings/queries";
import { activeCategories } from "@/features/taxonomy/queries";
import { SiteNav } from "./site-nav";

export async function SiteHeader({ social, navigation }: { social: Settings["social"]; navigation: Settings["navigation"] }) {
  const categories = await activeCategories().catch(() => []);
  return (
    <SiteNav
      categories={categories.map((c) => ({ href: `/category/${c.slug}`, label: c.name }))}
      socials={socialLinks(social).map((s) => ({ href: s.href, label: s.label, key: s.key }))}
      browse={navigation.browse}
      headerLinks={navigation.headerLinks}
    />
  );
}

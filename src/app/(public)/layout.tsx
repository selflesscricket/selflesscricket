import { AdsLoader } from "@/components/articles/ad-slot";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { getSettingsSafe } from "@/features/settings/queries";
import { activeCategories, categoriesOfType } from "@/features/taxonomy/queries";
import { jsonLd, organizationLd } from "@/lib/seo";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const [{ social, seo, ads, content, navigation }, categories] = await Promise.all([getSettingsSafe(), activeCategories().catch(() => [])]);
  const org = organizationLd(seo.siteTitle, [social.x, social.instagram, social.threads, social.youtube, social.facebook]);
  return (
    <div id="top">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-fg">
        Skip to content
      </a>
      <SiteHeader social={social} navigation={navigation} />
      <main id="main">{children}</main>
      <SiteFooter social={social} content={content} navigation={navigation} categories={categoriesOfType(categories, "cricket").map((c) => ({ href: `/category/${c.slug}`, label: c.name }))}
        politics={categoriesOfType(categories, "politics").map((c) => ({ href: `/category/${c.slug}`, label: c.name }))}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(org) }} />
      <AdsLoader ads={ads} />
    </div>
  );
}

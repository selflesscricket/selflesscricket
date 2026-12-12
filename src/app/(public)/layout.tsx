import { AdsLoader } from "@/components/articles/ad-slot";
import { socialLinks } from "@/components/branding/social-icons";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { LinkPrefetcher } from "@/components/layout/link-prefetcher";
import { getSettingsSafe } from "@/features/settings/queries";
import { jsonLd, organizationLd } from "@/lib/seo";

/**
 * Public pages render on every request from server-side data caches, which every save clears by tag. Netlify's
 * page cache (stale-while-revalidate) could keep serving a page long after an edit, so it isn't used for HTML.
 */
export const dynamic = "force-dynamic";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  const { social, seo, ads, content } = await getSettingsSafe();
  const org = organizationLd(seo.siteTitle, socialLinks(social).map((s) => s.href));
  return (
    <div id="top">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-fg">
        Skip to content
      </a>
      <SiteHeader social={social} />
      <main id="main">{children}</main>
      <SiteFooter social={social} content={content} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(org) }} />
      <AdsLoader ads={ads} />
      <LinkPrefetcher />
    </div>
  );
}

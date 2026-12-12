import Link from "@/components/ui/site-link";
import type { Metadata } from "next";
import { Container, PageHeader } from "@/components/articles/bits";
import { ArticleListing } from "@/components/articles/listing";
import { isFilteredQuery, parseFilters } from "@/features/articles/filters";
import { getSettings } from "@/features/settings/queries";
import { activeCategories, categoriesOfType } from "@/features/taxonomy/queries";
import { breadcrumbLd, jsonLd, pageMetadata } from "@/lib/seo";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const filtered = isFilteredQuery(await searchParams);
  return pageMetadata({ title: "Cricket", description: "Cricket news, IPL, international cricket, records and opinions from Selfless Cricket.", path: "/cricket", noindex: filtered });
}

/** All Cricket stories, with the Cricket categories as shortcuts. Politics stories never appear here. */
export default async function CricketPage({ searchParams }: Props) {
  const [categories, settings] = await Promise.all([activeCategories(), getSettings()]);
  const cricket = categoriesOfType(categories, "cricket");
  const filters = parseFilters(await searchParams);
  return (
    <>
      <PageHeader eyebrow="Section" title="Cricket" description="IPL, international cricket, records, opinions and everything in between." />
      <Container className="py-8 sm:py-12">
        {cricket.length > 0 && (
          <nav aria-label="Cricket categories" className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {cricket.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} className="inline-flex h-10 shrink-0 items-center rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border transition hover:ring-brand hover:text-brand-text">
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        <ArticleListing scope={{ kind: "all" }} filters={filters} basePath="/cricket" ads={settings.ads} empty="Cricket stories will appear here." />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([{ name: "Home", path: "/" }, { name: "Cricket", path: "/cricket" }])) }} />
      </Container>
    </>
  );
}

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
  return pageMetadata({ title: "Politics", description: "Political news, elections, policies and analysis from Selfless Cricket.", path: "/politics", noindex: filtered });
}

/** All Politics stories, with the Politics categories as shortcuts. Cricket stories never appear here. */
export default async function PoliticsPage({ searchParams }: Props) {
  const [categories, settings] = await Promise.all([activeCategories(), getSettings()]);
  const politics = categoriesOfType(categories, "politics");
  const filters = parseFilters(await searchParams);
  return (
    <>
      <PageHeader eyebrow="Section" title="Politics" description="Elections, government, policies and the people shaping them." />
      <Container className="py-8 sm:py-12">
        {politics.length > 0 && (
          <nav aria-label="Politics categories" className="no-scrollbar -mx-4 mb-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
            {politics.map((c) => (
              <Link key={c.id} href={`/category/${c.slug}`} className="inline-flex h-10 shrink-0 items-center rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border transition hover:ring-brand hover:text-brand-text">
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        <ArticleListing scope={{ kind: "politics" }} filters={filters} basePath="/politics" ads={settings.ads} hideFilters={["format"]} empty="Politics stories will appear here." />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([{ name: "Home", path: "/" }, { name: "Politics", path: "/politics" }])) }} />
      </Container>
    </>
  );
}

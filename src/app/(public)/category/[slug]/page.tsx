import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Container, PageHeader } from "@/components/articles/bits";
import { ArticleListing } from "@/components/articles/listing";
import { isFilteredQuery, parseFilters } from "@/features/articles/filters";
import { findRedirect } from "@/features/articles/queries";
import { getSettings } from "@/features/settings/queries";
import { categoryBySlug } from "@/features/taxonomy/queries";
import { breadcrumbLd, jsonLd, pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await categoryBySlug(slug);
  if (!c) return {};
  const filtered = isFilteredQuery(await searchParams);
  return pageMetadata({
    title: c.seo_title ?? c.name,
    description: c.seo_description ?? c.description ?? `Latest ${c.name} stories from Selfless Cricket.`,
    path: `/category/${c.slug}`,
    noindex: filtered,
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const [category, settings] = await Promise.all([categoryBySlug(slug), getSettings()]);
  if (!category) {
    // Retired categories (e.g. merged into "Other News") forward to their replacement.
    const r = await findRedirect(`/category/${slug}`).catch(() => null);
    if (r) permanentRedirect(r.to_path);
    notFound();
  }
  const filters = parseFilters(await searchParams);
  const politics = category.article_type === "politics";
  return (
    <>
      <PageHeader eyebrow={politics ? "Politics" : "Category"} title={category.name} description={category.description} />
      <Container className="py-8 sm:py-12">
      <ArticleListing scope={{ kind: "category", id: category.id }} filters={filters} basePath={`/category/${category.slug}`} ads={settings.ads} hideFilters={politics ? ["format"] : undefined} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd([{ name: "Home", path: "/" }, politics ? { name: "Politics", path: "/politics" } : { name: "Categories", path: "/blog" }, { name: category.name, path: `/category/${category.slug}` }])) }}
      />
    </Container>
    </>
  );
}

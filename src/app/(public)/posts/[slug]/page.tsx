import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { AdSlot } from "@/components/articles/ad-slot";
import { StoryRail, StoryRow } from "@/components/articles/article-card";
import { ArticleView } from "@/components/articles/article-view";
import { Container, SectionHeading } from "@/components/articles/bits";
import { findRedirect, getLiveArticle, relatedArticles, sidebarLatest } from "@/features/articles/queries";
import { approvedComments } from "@/features/comments/queries";
import { getSettings } from "@/features/settings/queries";
import { db } from "@/lib/supabase/server";
import { absoluteUrl, articleLd, breadcrumbLd, jsonLd, pageMetadata } from "@/lib/seo";

export const revalidate = 900;
export const dynamicParams = true;
// Every published story is rendered at build time so none has a slow first visit; new ones render once, then are cached.
export async function generateStaticParams() {
  const { data } = await db().from("articles").select("slug").eq("status", "published").lte("published_at", new Date().toISOString()).order("published_at", { ascending: false }).limit(1000);
  return ((data ?? []) as { slug: string }[]).map((a) => ({ slug: a.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await getLiveArticle(slug);
  if (!a) return {};
  const image = a.social?.url ?? a.hero?.url ?? null;
  const base = pageMetadata({
    title: a.seo_title ?? a.title,
    description: a.seo_description ?? a.summary,
    path: `/posts/${a.slug}`,
    image,
  });
  return {
    ...base,
    alternates: { canonical: a.canonical_url ?? absoluteUrl(`/posts/${a.slug}`) },
    openGraph: { ...base.openGraph, type: "article", publishedTime: a.published_at, modifiedTime: a.updated_at, section: a.category?.name },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await getLiveArticle(slug);
  if (!article) {
    const r = await findRedirect(`/posts/${slug}`);
    if (r) permanentRedirect(r.to_path);
    notFound();
  }

  const [related, latest, comments, settings] = await Promise.all([
    relatedArticles(article, 4),
    sidebarLatest(5, [article.id], article.article_type ?? "cricket"),
    approvedComments(article.id),
    getSettings(),
  ]);

  const crumbs = [
    { name: "Home", path: "/" },
    ...(article.category ? [{ name: article.category.name, path: `/category/${article.category.slug}` }] : []),
    { name: article.title, path: `/posts/${article.slug}` },
  ];

  return (
    <>
      <Container className="py-6 sm:py-10">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <ArticleView article={article} comments={comments} ads={settings.ads} breadcrumbs={crumbs} />
          </div>
          <aside className="hidden space-y-6 lg:sticky lg:top-24 lg:block lg:self-start">
            <section className="rounded-3xl bg-card p-3 shadow-card ring-1 ring-border/60">
              <h2 className="px-2 pt-2 pb-1 font-display text-base font-extrabold">Latest News</h2>
              {latest.map((a) => (
                <StoryRow key={a.id} a={a} />
              ))}
            </section>
            <AdSlot ads={settings.ads} placement="sidebar" />
          </aside>
        </div>
      </Container>
      {related.length > 0 && (
        <section className="border-t border-border bg-card/50 py-12">
          <Container>
            <SectionHeading title="Keep reading" eyebrow="Related stories" />
            <StoryRail items={related} />
          </Container>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(articleLd(article, settings.seo.siteTitle)) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbLd(crumbs)) }} />
    </>
  );
}

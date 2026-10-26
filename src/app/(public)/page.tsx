import Link from "next/link";
import { AdSlot } from "@/components/articles/ad-slot";
import { LeadStory, StoryCard, StoryRail, StoryRow } from "@/components/articles/article-card";
import { Container, EmptyState, SectionHeading } from "@/components/articles/bits";
import { LoadMore } from "@/components/articles/load-more";
import { BrandHero, Collaborators, Platforms, Stats } from "@/components/home/brand-hero";
import { articlesByIds, bestStories, latestArticles, listArticles, mostRead, onThisDay, trendingArticles } from "@/features/articles/queries";
import { homepageSections, type HomepageSection } from "@/features/homepage/queries";
import { getSettings, type Settings } from "@/features/settings/queries";
import { activeCategories, categoriesOfType, trendingTopics } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";
import type { ArticleCard } from "@/types/content";

export const revalidate = 900;

export async function generateMetadata() {
  const { seo } = await getSettings();
  return { ...pageMetadata({ title: `Cricket News | ${seo.siteTitle}`, description: seo.description, path: "/" }), title: { absolute: `Cricket News | ${seo.siteTitle}` } };
}

const BRAND_KINDS = new Set(["about", "collaborators", "ad"]);
/**
 * Shared sections show Cricket and Politics together (top story, Trending Now, Latest News, Most read, Trending
 * Topics). Everything else on the homepage is Cricket only; Politics gets its own section after the Cricket ones.
 */

export default async function HomePage() {
  const [sections, settings, allCategories] = await Promise.all([homepageSections(), getSettings(), activeCategories()]);
  const categories = categoriesOfType(allCategories, "cricket");
  const featured = sections.find((s) => s.kind === "featured");
  const lead = featured ? await featuredStory(featured) : null;
  // The featured story is excluded from the lists below it so it never appears twice.
  const exclude = lead ? [lead.id] : [];
  const [rendered, politics] = await Promise.all([
    Promise.all(sections.map((s) => renderSection(s, settings, lead, exclude))),
    listArticles({ kind: "politics" }, { page: 1 }, 8),
  ]);
  const firstPostIndex = sections.findIndex((s, i) => !BRAND_KINDS.has(s.kind) && rendered[i]);
  // Politics comes after all the Cricket sections (and only when there are Politics stories).
  const lastPostIndex = sections.findLastIndex((s, i) => !BRAND_KINDS.has(s.kind) && rendered[i]);
  const politicsSection = politics.items.length > 0 && (
    <Container className="pt-10 sm:pt-14">
      <section>
        <SectionHeading title="Politics" href="/politics" eyebrow="Beyond the boundary" />
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
          {politics.items.map((a) => (
            <StoryCard key={a.id} a={a} />
          ))}
        </div>
      </section>
    </Container>
  );

  if (rendered.every((r) => r === null) && !politicsSection) {
    return (
      <Container className="py-16">
        <EmptyState title="No stories yet">Published articles will appear here.</EmptyState>
      </Container>
    );
  }

  return (
    <>
      <h1 className="sr-only">Selfless Cricket — cricket news, stats and stories</h1>
      {rendered.map((node, i) => {
        if (!node) return null;
        const s = sections[i];
        const chips = i === firstPostIndex && categories.length > 0 && (
          <Container className="pt-10 sm:pt-14">
            <nav aria-label="Categories" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              <Link href="/search?sort=trending" className="inline-flex h-10 shrink-0 items-center rounded-full bg-fg px-4 text-sm font-bold text-bg">🔥 Trending</Link>
              {categories.map((c) => (
                <Link key={c.id} href={`/category/${c.slug}`} className="inline-flex h-10 shrink-0 items-center rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border transition hover:ring-brand hover:text-brand-text">
                  {c.name}
                </Link>
              ))}
            </nav>
          </Container>
        );
        return (
          <div key={s.id}>
            {chips}
            {BRAND_KINDS.has(s.kind) ? node : <Container className="pt-10 sm:pt-14">{node}</Container>}
            {i === lastPostIndex && politicsSection}
          </div>
        );
      })}
      {lastPostIndex === -1 && politicsSection}
    </>
  );
}

async function featuredStory(s: HomepageSection): Promise<ArticleCard | null> {
  if (s.picks.length) {
    const [pick] = await articlesByIds([s.picks[0].article_id]);
    if (pick) return pick;
  }
  const [latest] = await latestArticles(1, [], "any");
  return latest ?? null;
}

async function renderSection(s: HomepageSection, settings: Settings, lead: ArticleCard | null, exclude: string[]) {
  switch (s.kind) {
    case "about":
      return (
        <>
          <BrandHero social={settings.social} content={settings.content} />
          <Platforms about={settings.about} social={settings.social} />
          <Stats about={settings.about} />
        </>
      );

    case "collaborators":
      return <Collaborators brands={settings.about.collaborators} title={s.title} />;

    case "featured":
      return lead ? (
        <section>
          <SectionHeading title={s.title === "Featured" ? "Top story" : s.title} eyebrow="Editor's pick" />
          <LeadStory a={lead} />
        </section>
      ) : null;

    case "trending": {
      const items = (await trendingArticles(s.item_limit + 1, "any")).filter((a) => !exclude.includes(a.id)).slice(0, s.item_limit);
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} href="/search?sort=trending" eyebrow="Right now" />
          <ol className="grid gap-1 rounded-3xl bg-card p-2 shadow-card ring-1 ring-border/60 sm:grid-cols-2 sm:p-3 lg:grid-cols-3">
            {items.map((a, i) => (
              <li key={a.id}>
                <StoryRow a={a} rank={i + 1} />
              </li>
            ))}
          </ol>
        </section>
      );
    }

    case "latest": {
      const page = await listArticles({ kind: "mixed" }, { page: 1 }, s.item_limit);
      const items = page.items.filter((a) => !exclude.includes(a.id));
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} eyebrow="Fresh off the press" />
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {items.map((a, i) => (
              <StoryCard key={a.id} a={a} priority={i < 2} />
            ))}
          </div>
          <LoadMore initialPage={1} pages={page.pages} exclude={[...exclude, ...items.map((i) => i.id)]} />
        </section>
      );
    }

    case "most_read": {
      const items = await mostRead(7, s.item_limit, "any");
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} href="/best-stories" linkLabel="Best stories" eyebrow="Readers' choice" />
          <ol className="grid gap-1 rounded-3xl bg-card p-2 shadow-card ring-1 ring-border/60 sm:p-3 md:grid-cols-2 lg:grid-cols-3">
            {items.map((a, i) => (
              <li key={a.id}>
                <StoryRow a={a} rank={i + 1} />
              </li>
            ))}
          </ol>
        </section>
      );
    }

    case "category": {
      if (!s.category) return null;
      const { items } = await listArticles({ kind: "category", id: s.category.id }, {}, s.item_limit);
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} href={`/category/${s.category.slug}`} />
          <StoryRail items={items.slice(0, 4)} />
        </section>
      );
    }

    case "editor_picks": {
      const items = await articlesByIds(s.picks.map((p) => p.article_id).slice(0, s.item_limit));
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} eyebrow="Hand-picked" />
          <StoryRail items={items} />
        </section>
      );
    }

    case "best_stories": {
      const items = await bestStories(s.item_limit);
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} href="/best-stories" eyebrow="All-time favourites" />
          <StoryRail items={items} />
        </section>
      );
    }

    case "on_this_day": {
      const items = await onThisDay(s.item_limit);
      if (!items.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} eyebrow="From the archive" />
          <StoryRail items={items} columns={3} />
        </section>
      );
    }

    case "topics": {
      const topics = await trendingTopics(s.item_limit);
      if (!topics.length) return null;
      return (
        <section>
          <SectionHeading title={s.title} eyebrow="Talk of the town" />
          <ul className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="inline-flex h-10 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border transition hover:-translate-y-0.5 hover:ring-brand hover:text-brand-text">
                  # {t.name} <span className="rounded-full bg-surface px-2 py-0.5 text-[0.75rem] text-muted tabular-nums">{t.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      );
    }

    case "ad":
      return <Container>{<AdSlot ads={settings.ads} placement="home" />}</Container>;
  }
}

import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "@/components/ui/site-link";
import { Container, PageHeader } from "@/components/articles/bits";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { searchEntities } from "@/features/taxonomy/queries";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export const metadata: Metadata = { title: "Search", robots: { index: false, follow: true } };

const GROUPS = [
  { key: "players", label: "Players", prefix: "/player/" },
  { key: "teams", label: "Teams", prefix: "/team/" },
  { key: "tournaments", label: "Tournaments", prefix: "/tournament/" },
  { key: "categories", label: "Categories", prefix: "/category/" },
  { key: "tags", label: "Tags", prefix: "/tag/" },
] as const;

export default async function SearchPage({ searchParams }: Props) {
  const filters = parseFilters(await searchParams);
  const q = filters.q ?? "";
  const entities = q.length >= 2 ? await searchEntities(q) : null;
  const title = q ? `“${q}”` : filters.sort === "trending" ? "Trending now" : "Latest news";
  return (
    <>
      <PageHeader eyebrow={q ? "Search results" : "Explore"} title={title}>
        <form action="/search" className="mt-6 flex max-w-xl items-center gap-2 rounded-full bg-white p-1.5 pl-4 text-black shadow-2xl" role="search">
          <Search className="h-5 w-5 shrink-0 text-black/40" />
          <input name="q" defaultValue={q} placeholder="Search stories, players, teams…" aria-label="Search" className="h-10 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-black/40" />
          {filters.sort !== "latest" && <input type="hidden" name="sort" value={filters.sort} />}
          <button type="submit" className="h-10 rounded-full bg-brand px-5 text-sm font-bold text-brand-fg">Search</button>
        </form>
      </PageHeader>
      <Container className="py-8 sm:py-12">
        {entities && GROUPS.some((g) => entities[g.key].length) && (
          <div className="mb-8 space-y-3 rounded-3xl bg-card p-4 ring-1 ring-border/60">
            {GROUPS.map((g) =>
              entities[g.key].length ? (
                <div key={g.key} className="flex flex-wrap items-center gap-2">
                  <span className="w-24 text-[0.75rem] font-bold tracking-widest text-subtle uppercase">{g.label}</span>
                  {entities[g.key].map((e) => (
                    <Link key={e.slug} href={`${g.prefix}${e.slug}`} className="inline-flex h-9 items-center rounded-full bg-surface px-4 text-sm font-semibold hover:bg-brand hover:text-brand-fg">
                      {e.name}
                    </Link>
                  ))}
                </div>
              ) : null,
            )}
          </div>
        )}
        {/* Search and the Trending page cover the whole site, like the homepage's shared sections. */}
        <ArticleListing scope={{ kind: "mixed" }} filters={filters} basePath="/search" />
      </Container>
    </>
  );
}

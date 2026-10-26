import { Suspense, type ReactNode } from "react";
import { FilterBar, type FilterKey } from "@/components/filters/filter-bar";
import { filtersToQuery, hasActiveFilters, type ArticleFilters } from "@/features/articles/filters";
import { facetCounts, listArticles, type Scope } from "@/features/articles/queries";
import type { Settings } from "@/features/settings/queries";
import { AdSlot } from "./ad-slot";
import { StoryGrid } from "./article-card";
import { EmptyState, Pagination } from "./bits";

/** Filterable, paginated article listing used by category, player, team, tournament, tag, year and search pages. */
export async function ArticleListing({
  scope,
  filters,
  basePath,
  ads,
  showFilters = true,
  hideFilters,
  empty = "No stories here yet.",
}: {
  scope: Scope;
  filters: ArticleFilters;
  basePath: string;
  ads?: Settings["ads"];
  showFilters?: boolean;
  hideFilters?: FilterKey[];
  empty?: ReactNode;
}) {
  const [page, counts] = await Promise.all([listArticles(scope, filters, 12), showFilters ? facetCounts(scope, filters) : Promise.resolve(undefined)]);
  const filtered = hasActiveFilters(filters);
  const [first, rest] = [page.items.slice(0, 6), page.items.slice(6)];
  return (
    <>
      {showFilters && (
        <Suspense fallback={<div className="mb-6 h-10" />}>
          <FilterBar counts={counts} hide={hideFilters} />
        </Suspense>
      )}
      {page.total > 0 && (
        <p className="mb-4 text-sm font-medium text-muted" aria-live="polite">
          {page.total} {page.total === 1 ? "story" : "stories"}
          {filtered ? " match" : ""}
        </p>
      )}
      {page.items.length === 0 ? (
        <EmptyState title={filtered ? "No stories match these filters" : "Nothing here yet"}>
          {filtered ? "Try removing a filter or widening the time period." : empty}
        </EmptyState>
      ) : (
        <>
          <StoryGrid items={first} />
          {ads && rest.length > 0 && <AdSlot ads={ads} placement="listing" />}
          {rest.length > 0 && <StoryGrid items={rest} className="mt-5" />}
        </>
      )}
      <Pagination page={page.page} pages={page.pages} hrefFor={(p) => `${basePath}${filtersToQuery({ ...filters, page: p })}`} />
    </>
  );
}

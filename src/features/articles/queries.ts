import "server-only";
import { after } from "next/server";
import { cache } from "react";
import { ARTICLES_TAG, articleTag, cached, cachedBy, cachedTimed, REDIRECTS_TAG } from "@/lib/cache";
import { db } from "@/lib/supabase/server";
import type { ArticleCard, ArticleFull, CategoryRef, EntityRef, MediaRef, Paged } from "@/types/content";
import type { ArticleType } from "@/lib/article-types";
import { PERIODS, READ_TIMES, type ArticleFilters } from "./filters";

/** Public reads only ever see live articles: published/scheduled with a publish time in the past. */
export const CARD_SELECT =
  "id, title, slug, summary, published_at, reading_minutes, story_type, cricket_format, article_type, like_count, comment_count, total_views," +
  " hero:media!articles_hero_media_id_fkey(id, url, alt, width, height, provider)," +
  " category:categories!articles_primary_category_id_fkey(name, slug)";

const LIVE_STATUSES = ["published", "scheduled"];

/** Starts an articles query restricted to live articles. */
function liveSelect(select: string, options?: { count?: "exact" }) {
  return db()
    .from("articles")
    .select(select, options)
    .in("status", LIVE_STATUSES)
    .lte("published_at", new Date().toISOString());
}

const asCards = (rows: unknown): ArticleCard[] => (rows ?? []) as ArticleCard[];

/** Which stories a feed shows: general feeds are Cricket only, the Politics section is Politics only. */
export type Feed = ArticleType | "any";
const ofType = <Q extends { eq: (column: string, value: string) => Q }>(q: Q, feed: Feed): Q => (feed === "any" ? q : q.eq("article_type", feed));

export type Scope =
  | { kind: "all" } // Cricket stories (the main site feeds)
  | { kind: "politics" } // Politics stories
  | { kind: "mixed" } // both: shared feeds (Latest, Trending) and search
  | { kind: "category"; id: string }
  | { kind: "player"; id: string }
  | { kind: "team"; id: string }
  | { kind: "tournament"; id: string }
  | { kind: "tag"; id: string }
  | { kind: "year"; year: number };

const SCOPE_JOIN: Record<string, { table: string; column: string }> = {
  category: { table: "article_categories", column: "category_id" },
  player: { table: "article_players", column: "player_id" },
  team: { table: "article_teams", column: "team_id" },
  tournament: { table: "article_tournaments", column: "tournament_id" },
  tag: { table: "article_tags", column: "tag_id" },
};

/** "all" means Cricket, "politics" Politics, "mixed" both; category, player, tag… pages show whatever is linked to them. */
function scopeFeed(scope: Scope): Feed {
  if (scope.kind === "all") return "cricket";
  if (scope.kind === "politics") return "politics";
  return "any";
}

/** Paginated, filterable listing used by the homepage "load more", categories, entities and search. */
async function listArticlesUncached(
  scope: Scope,
  filters: Partial<ArticleFilters> = {},
  pageSize = 12,
): Promise<Paged<ArticleCard>> {
  const page = filters.page ?? 1;
  const join = scope.kind in SCOPE_JOIN ? SCOPE_JOIN[scope.kind] : null;
  const select = join ? `${CARD_SELECT}, ${join.table}!inner(${join.column})` : CARD_SELECT;

  let q = liveSelect(select, { count: "exact" });
  q = ofType(q, scopeFeed(scope));
  if (join && "id" in scope) q = q.eq(`${join.table}.${join.column}`, scope.id);
  if (scope.kind === "year") {
    q = q.gte("published_at", `${scope.year}-01-01T00:00:00+05:30`).lt("published_at", `${scope.year + 1}-01-01T00:00:00+05:30`);
  }
  if (filters.q) q = q.textSearch("search", filters.q, { type: "websearch", config: "english" });
  if (filters.type) q = q.eq("story_type", filters.type);
  if (filters.format) q = q.eq("cricket_format", filters.format);
  if (filters.period) {
    const hours = PERIODS.find((p) => p.value === filters.period)!.hours;
    q = q.gte("published_at", new Date(Date.now() - hours * 3_600_000).toISOString());
  }
  if (filters.read) {
    const r = READ_TIMES.find((x) => x.value === filters.read)!;
    q = q.gte("reading_minutes", r.min).lte("reading_minutes", r.max);
  }

  const order: Record<string, string> = {
    latest: "published_at",
    most_read: "total_views",
    most_liked: "like_count",
    most_discussed: "comment_count",
    trending: "trending_score",
  };
  q = q.order(order[filters.sort ?? "latest"], { ascending: false });
  if (filters.sort && filters.sort !== "latest") q = q.order("published_at", { ascending: false });

  const from = (page - 1) * pageSize;
  const { data, count, error } = await q.range(from, from + pageSize - 1);
  if (error) throw new Error(`listArticles: ${error.message}`);
  const total = count ?? 0;
  return { items: asCards(data), total, page, pages: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Top matches for the instant search box: no total count, which full-text search would otherwise compute. */
export async function quickSearchArticles(term: string, limit = 8): Promise<ArticleCard[]> {
  const { data, error } = await liveSelect(CARD_SELECT)
    .textSearch("search", term, { type: "websearch", config: "english" })
    .order("published_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`quickSearchArticles: ${error.message}`);
  return asCards(data);
}

async function latestArticlesUncached(limit: number, excludeIds: string[] = [], feed: Feed = "cricket"): Promise<ArticleCard[]> {
  let q = ofType(liveSelect(CARD_SELECT), feed).order("published_at", { ascending: false });
  if (excludeIds.length) q = q.not("id", "in", `(${excludeIds.join(",")})`);
  const { data } = await q.limit(limit);
  return asCards(data);
}

async function trendingArticlesUncached(limit: number, feed: Feed = "cricket"): Promise<ArticleCard[]> {
  await refreshTrendingScores().catch(() => 0);
  const { data } = await ofType(liveSelect(CARD_SELECT), feed)
    .gt("trending_score", 0)
    .order("trending_score", { ascending: false })
    .limit(limit);
  const items = asCards(data);
  // With no recent engagement yet, fall back to the newest stories rather than an empty block.
  return items.length ? items : latestArticles(limit, [], feed);
}

/** Most read in the last `days` days from view events; falls back to all-time totals. */
async function mostReadUncached(days: number, limit: number, feed: Feed = "cricket"): Promise<ArticleCard[]> {
  const { data: rows } = await db().rpc("most_read", { p_days: days, p_limit: limit });
  const ids = ((rows ?? []) as { article_id: string }[]).map((r) => r.article_id);
  if (ids.length >= Math.min(3, limit)) {
    const { data } = await ofType(liveSelect(CARD_SELECT), feed).in("id", ids);
    const byId = new Map(asCards(data).map((a) => [a.id, a]));
    const items = ids.map((id) => byId.get(id)).filter((a): a is ArticleCard => Boolean(a));
    if (items.length >= Math.min(3, limit)) return items;
  }
  return bestStories(limit);
}

/** All-time most viewed (including views carried over from the old CMS). */
async function bestStoriesUncached(limit: number, page = 1): Promise<ArticleCard[]> {
  const from = (page - 1) * limit;
  const { data } = await ofType(liveSelect(CARD_SELECT), "cricket")
    .gt("total_views", 0)
    .order("total_views", { ascending: false })
    .range(from, from + limit - 1);
  return asCards(data);
}

async function onThisDayUncached(limit: number): Promise<ArticleCard[]> {
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
  const { data: rows } = await db().rpc("on_this_day", { p_month: now.getMonth() + 1, p_day: now.getDate(), p_limit: limit });
  const ids = ((rows ?? []) as { id: string }[]).map((r) => r.id);
  if (!ids.length) return [];
  const { data } = await db().from("articles").select(CARD_SELECT).in("id", ids).eq("article_type", "cricket").order("published_at", { ascending: false });
  return asCards(data);
}

async function articlesByIdsUncached(ids: string[]): Promise<ArticleCard[]> {
  if (!ids.length) return [];
  const { data } = await liveSelect(CARD_SELECT).in("id", ids);
  const byId = new Map(asCards(data).map((a) => [a.id, a]));
  return ids.map((id) => byId.get(id)).filter((a): a is ArticleCard => Boolean(a));
}

export type FacetCounts = Record<"type" | "format" | "period" | "read", Record<string, number>>;

/**
 * How many stories each filter option would return, given the other active filters. Lets the filter UI
 * show counts and disable options that would lead to an empty page. One small query over the scope.
 */
async function facetCountsUncached(scope: Scope, filters: Partial<ArticleFilters>): Promise<FacetCounts> {
  const join = scope.kind in SCOPE_JOIN ? SCOPE_JOIN[scope.kind] : null;
  const select = `id, story_type, cricket_format, published_at, reading_minutes${join ? `, ${join.table}!inner(${join.column})` : ""}`;
  let q = ofType(liveSelect(select), scopeFeed(scope));
  if (join && "id" in scope) q = q.eq(`${join.table}.${join.column}`, scope.id);
  if (scope.kind === "year") q = q.gte("published_at", `${scope.year}-01-01T00:00:00+05:30`).lt("published_at", `${scope.year + 1}-01-01T00:00:00+05:30`);
  if (filters.q) q = q.textSearch("search", filters.q, { type: "websearch", config: "english" });
  const { data } = await q.limit(5000);
  type Row = { story_type: string; cricket_format: string | null; published_at: string; reading_minutes: number };
  const rows = (data ?? []) as unknown as Row[];
  const now = Date.now();

  const tests: Record<keyof FacetCounts, (r: Row, v: string) => boolean> = {
    type: (r, v) => r.story_type === v,
    format: (r, v) => r.cricket_format === v,
    period: (r, v) => now - new Date(r.published_at).getTime() <= PERIODS.find((p) => p.value === v)!.hours * 3_600_000,
    read: (r, v) => {
      const t = READ_TIMES.find((x) => x.value === v)!;
      return r.reading_minutes >= t.min && r.reading_minutes <= t.max;
    },
  };
  const options: Record<keyof FacetCounts, readonly string[]> = {
    type: ["news", "match_report", "analysis", "opinion"],
    format: ["test", "odi", "t20"],
    period: PERIODS.map((p) => p.value),
    read: READ_TIMES.map((r) => r.value),
  };
  const out = {} as FacetCounts;
  for (const key of Object.keys(options) as (keyof FacetCounts)[]) {
    // Each group is counted with every *other* active filter applied.
    const base = rows.filter((r) =>
      (Object.keys(tests) as (keyof FacetCounts)[]).every((k) => k === key || !filters[k] || tests[k](r, filters[k] as string)),
    );
    out[key] = Object.fromEntries(options[key].map((v) => [v, base.filter((r) => tests[key](r, v)).length]));
  }
  return out;
}

/** Recomputes Trending scores at most every 15 minutes (the cron does it too, when deployed). */
const refreshTrendingScores = cached(
  async () => {
    await db().rpc("refresh_trending");
    return Date.now();
  },
  "articles:trending-refresh",
  900,
);

export const facetCounts = cached(facetCountsUncached, "articles:facets");
const listArticlesCached = cached(listArticlesUncached, "articles:listArticles");
export async function listArticles(scope: Scope, filters: Partial<ArticleFilters> = {}, pageSize = 12) {
  if (filters.sort === "trending") await refreshTrendingScores().catch(() => 0);
  return listArticlesCached(scope, filters, pageSize);
}
export const latestArticles = cached(latestArticlesUncached, "articles:latestArticles");
export const trendingArticles = cached(trendingArticlesUncached, "articles:trendingArticles");
export const mostRead = cached(mostReadUncached, "articles:mostRead");
export const bestStories = cached(bestStoriesUncached, "articles:bestStories");
export const onThisDay = cached(onThisDayUncached, "articles:onThisDay");
export const articlesByIds = cached(articlesByIdsUncached, "articles:articlesByIds");

// Story-page sidebars ("Related", "Latest news") refresh every few minutes on their own, so a save
// elsewhere doesn't force every story page to rebuild.
const listArticlesTimed = cachedTimed(listArticlesUncached, "articles:listTimed");
const latestTimed = cachedTimed(latestArticlesUncached, "articles:latestTimed");
export const sidebarLatest = latestTimed;

const FULL_SELECT =
  `${CARD_SELECT}, subtitle, body_html, updated_at, author_name, seo_title, seo_description, canonical_url, source_url, comments_enabled, status,` +
  " social:media!articles_social_media_id_fkey(id, url, alt, width, height, provider)," +
  " players:article_players(player:players(id, name, slug))," +
  " teams:article_teams(team:teams(id, name, slug))," +
  " tournaments:article_tournaments(tournament:tournaments(id, name, slug))," +
  " tags:article_tags(tag:tags(id, name, slug))," +
  " categories:article_categories(category:categories(id, name, slug))";

type RawFull = Omit<ArticleFull, "players" | "teams" | "tournaments" | "tags" | "categories"> & {
  status: string;
  players: { player: EntityRef }[];
  teams: { team: EntityRef }[];
  tournaments: { tournament: EntityRef }[];
  tags: { tag: EntityRef }[];
  categories: { category: CategoryRef }[];
};

function flatten(raw: RawFull): ArticleFull {
  return {
    ...raw,
    players: raw.players.map((p) => p.player).filter(Boolean),
    teams: raw.teams.map((t) => t.team).filter(Boolean),
    tournaments: raw.tournaments.map((t) => t.tournament).filter(Boolean),
    tags: raw.tags.map((t) => t.tag).filter(Boolean),
    categories: raw.categories.map((c) => c.category).filter(Boolean),
  };
}

const liveArticleCached = cachedBy(
  async (slug: string): Promise<ArticleFull | null> => {
    const { data } = await liveSelect(FULL_SELECT).eq("slug", slug).maybeSingle();
    return data ? flatten(data as unknown as RawFull) : null;
  },
  "articles:live",
  (slug) => [articleTag(slug), ARTICLES_TAG],
);
export const getLiveArticle = cache(liveArticleCached);

/** Admin preview: any status. Caller must have checked requireAdmin(). */
export async function getArticleForPreview(id: string): Promise<ArticleFull | null> {
  const { data } = await db().from("articles").select(FULL_SELECT).eq("id", id).maybeSingle();
  return data ? flatten(data as unknown as RawFull) : null;
}

/** Related = shares a player/team/tournament, else same category, else latest. */
export async function relatedArticles(article: ArticleFull, limit = 4): Promise<ArticleCard[]> {
  const seen = new Set([article.id]);
  const out: ArticleCard[] = [];
  const add = (rows: ArticleCard[]) => {
    for (const r of rows) {
      if (seen.has(r.id) || out.length >= limit) continue;
      seen.add(r.id);
      out.push(r);
    }
  };
  const scopes: Scope[] = [
    ...article.players.slice(0, 2).map((p) => ({ kind: "player" as const, id: p.id })),
    ...article.teams.slice(0, 1).map((t) => ({ kind: "team" as const, id: t.id })),
    ...article.categories.slice(0, 1).flatMap((c) => (c.id ? [{ kind: "category" as const, id: c.id }] : [])),
  ];
  // All candidates are fetched at once (each is cached), then merged in priority order.
  // Politics stories fall back to the latest Politics stories, Cricket stories to the latest Cricket ones.
  const [lists, latest] = await Promise.all([
    Promise.all(scopes.map((scope) => listArticlesTimed(scope, {}, limit + 1))),
    latestTimed(limit + 1, [], article.article_type ?? "cricket"),
  ]);
  for (const l of lists) add(l.items);
  add(latest);
  return out;
}

/**
 * Redirect lookups are cached, misses included: unknown addresses (mostly bots probing /wp-login.php and the like)
 * then cost no database round trip. Saving or deleting a redirect clears REDIRECTS_TAG.
 */
const redirectFor = cachedBy(
  async (path: string): Promise<{ id: string; to_path: string; status_code: number } | null> => {
    const { data } = await db().from("redirects").select("id, to_path, status_code").eq("from_path", path).maybeSingle();
    return data ?? null;
  },
  "redirects:lookup",
  () => [REDIRECTS_TAG],
);

export async function findRedirect(path: string): Promise<{ to_path: string; status_code: number } | null> {
  const r = await redirectFor(path);
  if (!r) return null;
  // The hit counter is only a statistic: counted after the response is sent, never delaying the redirect.
  after(async () => {
    const { data } = await db().from("redirects").select("hits").eq("id", r.id).maybeSingle();
    if (data) await db().from("redirects").update({ hits: (data.hits as number) + 1 }).eq("id", r.id);
  });
  return r;
}

export type { MediaRef };

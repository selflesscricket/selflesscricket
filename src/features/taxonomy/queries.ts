import "server-only";
import type { ArticleType } from "@/lib/article-types";
import { cache } from "react";
import { cached, cachedTag, TAXONOMY_TAG } from "@/lib/cache";
import { db } from "@/lib/supabase/server";
import type { MediaRef } from "@/types/content";

export type Category = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  seo_title: string | null;
  seo_description: string | null;
  sort_order: number;
  active: boolean;
  /** Cricket or Politics (missing only before the politics migration runs, which means Cricket). */
  article_type?: ArticleType;
};

/** Categories of one type, keeping their order. */
export const categoriesOfType = <C extends { article_type?: ArticleType }>(cats: C[], type: ArticleType): C[] =>
  cats.filter((c) => (c.article_type ?? "cricket") === type);

export type Team = {
  id: string;
  name: string;
  slug: string;
  short_name: string | null;
  kind: "international" | "franchise" | "domestic";
  description: string | null;
  logo: MediaRef | null;
};

export type Player = {
  id: string;
  name: string;
  slug: string;
  role: string | null;
  batting_style: string | null;
  bowling_style: string | null;
  bio: string | null;
  photo: MediaRef | null;
  team: { name: string; slug: string } | null;
};

export type Tournament = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  cricket_format: "test" | "odi" | "t20" | null;
  logo: MediaRef | null;
};

const MEDIA = "id, url, alt, width, height, provider";

// Used by the header and footer on every page, so it is not cleared by story saves (only by category changes).
export const activeCategories = cache(cachedTag(async (): Promise<Category[]> => {
  const { data } = await db().from("categories").select("*").eq("active", true).order("sort_order").order("name");
  return (data ?? []) as Category[];
}, "tax:activeCategories", TAXONOMY_TAG));

/** Live article counts per category, for the categories index. */
async function categoryCountsUncached(): Promise<Record<string, number>> {
  const cats = await activeCategories();
  const now = new Date().toISOString();
  const entries = await Promise.all(
    cats.map(async (c) => {
      const { count } = await db()
        .from("articles")
        .select("id, article_categories!inner(category_id)", { count: "exact", head: true })
        .eq("article_categories.category_id", c.id)
        .in("status", ["published", "scheduled"])
        .lte("published_at", now);
      return [c.id, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(entries);
}

export const categoryBySlug = cache(cached(async (slug: string): Promise<Category | null> => {
  const { data } = await db().from("categories").select("*").eq("slug", slug).eq("active", true).maybeSingle();
  return data as Category | null;
}, "tax:categoryBySlug"));

async function listTeamsUncached(): Promise<Team[]> {
  const { data } = await db().from("teams").select(`id, name, slug, short_name, kind, description, logo:media(${MEDIA})`).order("name");
  return (data ?? []) as unknown as Team[];
}

export const teamBySlug = cache(cached(async (slug: string) => {
  const { data } = await db()
    .from("teams")
    .select(`id, name, slug, short_name, kind, description, logo:media(${MEDIA}), players(id, name, slug), tournament_teams(tournament:tournaments(name, slug))`)
    .eq("slug", slug)
    .maybeSingle();
  return data as unknown as
    | (Team & { players: { id: string; name: string; slug: string }[]; tournament_teams: { tournament: { name: string; slug: string } }[] })
    | null;
}, "tax:teamBySlug"));

async function listPlayersUncached(): Promise<Player[]> {
  const { data } = await db()
    .from("players")
    .select(`id, name, slug, role, batting_style, bowling_style, bio, photo:media(${MEDIA}), team:teams(name, slug)`)
    .order("name");
  return (data ?? []) as unknown as Player[];
}

export const playerBySlug = cache(cached(async (slug: string): Promise<Player | null> => {
  const { data } = await db()
    .from("players")
    .select(`id, name, slug, role, batting_style, bowling_style, bio, photo:media(${MEDIA}), team:teams(name, slug)`)
    .eq("slug", slug)
    .maybeSingle();
  return data as unknown as Player | null;
}, "tax:playerBySlug"));

async function listTournamentsUncached(): Promise<Tournament[]> {
  const { data } = await db().from("tournaments").select(`id, name, slug, description, cricket_format, logo:media(${MEDIA})`).order("name");
  return (data ?? []) as unknown as Tournament[];
}

export const tournamentBySlug = cache(cached(async (slug: string) => {
  const { data } = await db()
    .from("tournaments")
    .select(`id, name, slug, description, cricket_format, logo:media(${MEDIA}), tournament_teams(team:teams(name, slug))`)
    .eq("slug", slug)
    .maybeSingle();
  return data as unknown as (Tournament & { tournament_teams: { team: { name: string; slug: string } }[] }) | null;
}, "tax:tournamentBySlug"));

export const tagBySlug = cache(cached(async (slug: string) => {
  const { data } = await db().from("tags").select("id, name, slug").eq("slug", slug).maybeSingle();
  return data as { id: string; name: string; slug: string } | null;
}, "tax:tagBySlug"));

/**
 * Trending topics = the players/teams/tournaments most mentioned by articles from the last
 * 30 days. Computed from real article links, never hand-written counts.
 */
/**
 * Most-mentioned topics in the last 30 days. Cricket topics are players, teams and tournaments; Politics topics are
 * politicians, parties and regions (grouped tags). Politics gets up to a third of the places when it has activity,
 * so one side can't crowd the other out completely.
 */
async function trendingTopicsUncached(limit: number): Promise<{ name: string; href: string; count: number }[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const query = (select: string) =>
    db()
      .from("articles")
      .select(select)
      .in("status", ["published", "scheduled"])
      .lte("published_at", new Date().toISOString())
      .gte("published_at", since)
      .limit(300);
  const cricketSelect = "article_players(player:players(name, slug)), article_teams(team:teams(name, slug)), article_tournaments(tournament:tournaments(name, slug))";
  let res = await query(`${cricketSelect}, article_tags(tag:tags(name, slug, tag_group))`);
  // Before the tag-group migration there's no tag_group column: cricket topics only.
  if (res.error) res = await query(cricketSelect);
  type Named = { name: string; slug: string } | null;
  type Row = {
    article_players: { player: Named }[];
    article_teams: { team: Named }[];
    article_tournaments: { tournament: Named }[];
    article_tags?: { tag: (Named & { tag_group?: string | null }) | null }[];
  };
  type Topic = { name: string; href: string; count: number };
  const cricket = new Map<string, Topic>();
  const politics = new Map<string, Topic>();
  const bump = (map: Map<string, Topic>, name: string, href: string) => map.set(href, { name, href, count: (map.get(href)?.count ?? 0) + 1 });
  for (const row of (res.data ?? []) as unknown as Row[]) {
    row.article_players.forEach((p) => p.player && bump(cricket, p.player.name, `/player/${p.player.slug}`));
    row.article_teams.forEach((t) => t.team && bump(cricket, t.team.name, `/team/${t.team.slug}`));
    row.article_tournaments.forEach((t) => t.tournament && bump(cricket, t.tournament.name, `/tournament/${t.tournament.slug}`));
    row.article_tags?.forEach((t) => t.tag?.tag_group && bump(politics, t.tag.name, `/tag/${t.tag.slug}`));
  }
  const byCount = (m: Map<string, Topic>) => [...m.values()].sort((a, b) => b.count - a.count);
  const pol = byCount(politics).slice(0, Math.ceil(limit / 3));
  const cri = byCount(cricket).slice(0, limit - pol.length);
  // Fill any space left (e.g. little cricket activity) with more politics topics.
  const extra = byCount(politics).slice(pol.length, pol.length + (limit - pol.length - cri.length));
  return [...cri, ...pol, ...extra].sort((a, b) => b.count - a.count);
}

async function archiveYearsUncached(): Promise<{ year: number; articles: number }[]> {
  const { data } = await db().rpc("archive_years");
  return ((data ?? []) as { year: number; articles: number }[]).map((r) => ({ year: Number(r.year), articles: Number(r.articles) }));
}

/** Search across entities (articles are searched separately with full-text search). */
async function searchEntitiesUncached(q: string) {
  const pattern = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
  const [players, teams, tournaments, tags, categories] = await Promise.all([
    db().from("players").select("name, slug").ilike("name", pattern).limit(6),
    db().from("teams").select("name, slug").ilike("name", pattern).limit(6),
    db().from("tournaments").select("name, slug").ilike("name", pattern).limit(6),
    db().from("tags").select("name, slug").ilike("name", pattern).limit(6),
    db().from("categories").select("name, slug").eq("active", true).ilike("name", pattern).limit(6),
  ]);
  type E = { name: string; slug: string };
  return {
    players: (players.data ?? []) as E[],
    teams: (teams.data ?? []) as E[],
    tournaments: (tournaments.data ?? []) as E[],
    tags: (tags.data ?? []) as E[],
    categories: (categories.data ?? []) as E[],
  };
}

export const categoryCounts = cached(categoryCountsUncached, "tax:categoryCounts");

export const listTeams = cached(listTeamsUncached, "tax:listTeams");

export const listPlayers = cached(listPlayersUncached, "tax:listPlayers");

export const listTournaments = cached(listTournamentsUncached, "tax:listTournaments");

export const trendingTopics = cached(trendingTopicsUncached, "tax:trendingTopics");

export const archiveYears = cached(archiveYearsUncached, "tax:archiveYears");

export const searchEntities = cached(searchEntitiesUncached, "tax:searchEntities");

export type TagGroup = "politician" | "party" | "region";

/** Tags marked as politicians, parties or regions (Admin → Website → Tags), for the Browse pages. */
export const tagsInGroup = cachedTag(
  async (group: TagGroup): Promise<{ id: string; name: string; slug: string }[]> => {
    const { data, error } = await db().from("tags").select("id, name, slug").eq("tag_group", group).order("name");
    // Before the tag-group migration runs the column doesn't exist yet: show the empty state, not an error.
    if (error) return [];
    return (data ?? []) as { id: string; name: string; slug: string }[];
  },
  "tax:tagsInGroup",
  TAXONOMY_TAG,
);

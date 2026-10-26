import "server-only";
import { ARTICLE_TYPES, type ArticleType } from "@/lib/article-types";
import { TAG_GROUPS, type TagGroup } from "@/lib/tag-groups";
import { z } from "zod";
import { cached, cachedAdmin } from "@/lib/cache";
import { db } from "@/lib/supabase/server";

export const adminListSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  status: z.enum(["draft", "scheduled", "published", "archived"]).optional().catch(undefined),
  category: z.string().uuid().optional().catch(undefined),
  articleType: z.enum(ARTICLE_TYPES).optional().catch(undefined),
  type: z.enum(["news", "match_report", "analysis", "opinion"]).optional().catch(undefined),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().catch(undefined),
  page: z.coerce.number().int().min(1).catch(1).default(1),
});
export type AdminListFilters = z.infer<typeof adminListSchema>;

export type AdminArticleRow = {
  id: string;
  title: string;
  slug: string;
  status: string;
  published_at: string | null;
  updated_at: string;
  story_type: string;
  article_type?: ArticleType;
  total_views: number;
  like_count: number;
  comment_count: number;
  source_x_post_id: string | null;
  category: { name: string } | null;
};

async function adminListArticlesUncached(f: AdminListFilters, pageSize = 25) {
  let q = db()
    .from("articles")
    .select("id, title, slug, status, published_at, updated_at, story_type, article_type, total_views, like_count, comment_count, source_x_post_id, category:categories!articles_primary_category_id_fkey(name)", { count: "exact" });
  if (f.q) q = q.ilike("title", `%${f.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  if (f.status) q = q.eq("status", f.status);
  if (f.category) q = q.eq("primary_category_id", f.category);
  if (f.articleType) q = q.eq("article_type", f.articleType);
  if (f.type) q = q.eq("story_type", f.type);
  if (f.from) q = q.gte("published_at", `${f.from}T00:00:00+05:30`);
  if (f.to) q = q.lte("published_at", `${f.to}T23:59:59+05:30`);
  const from = (f.page - 1) * pageSize;
  const { data, count, error } = await q.order("updated_at", { ascending: false }).range(from, from + pageSize - 1);
  if (error) throw new Error(error.message);
  return { items: (data ?? []) as unknown as AdminArticleRow[], total: count ?? 0, pages: Math.max(1, Math.ceil((count ?? 0) / pageSize)) };
}

/**
 * Cached for up to a minute and cleared on every article change (refreshArticles/refreshAdmin), so the list opens instantly
 * yet always reflects saves, publishes and deletes. View/like counts may lag by up to a minute.
 */
export const adminListArticles = cachedAdmin(adminListArticlesUncached, "admin:articles");

export type EditorArticle = {
  id: string;
  title: string;
  subtitle: string | null;
  summary: string | null;
  slug: string;
  body_html: string;
  body_json: unknown;
  status: string;
  published_at: string | null;
  updated_at: string;
  primary_category_id: string | null;
  /** Cricket or Politics (missing only before the politics migration runs). */
  article_type?: ArticleType;
  story_type: "news" | "match_report" | "analysis" | "opinion";
  cricket_format: "test" | "odi" | "t20" | null;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  source_url: string | null;
  source_x_post_id: string | null;
  author_name: string;
  comments_enabled: boolean;
  hero: { id: string; url: string; alt: string; width: number | null; height: number | null; provider: "cloudinary" | "external" } | null;
  social: { id: string; url: string; alt: string; width: number | null; height: number | null; provider: "cloudinary" | "external" } | null;
  categoryIds: string[];
  playerIds: string[];
  teamIds: string[];
  tournamentIds: string[];
  tagNames: string[];
};

const MEDIA = "id, url, alt, width, height, provider";

export async function editorArticle(id: string): Promise<EditorArticle | null> {
  const { data } = await db()
    .from("articles")
    .select(
      `*, hero:media!articles_hero_media_id_fkey(${MEDIA}), social:media!articles_social_media_id_fkey(${MEDIA}),` +
        " article_categories(category_id), article_players(player_id), article_teams(team_id), article_tournaments(tournament_id), article_tags(tag:tags(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;
  type L<K extends string> = Record<K, string>[];
  const d = data as unknown as EditorArticle & {
    article_categories: L<"category_id">;
    article_players: L<"player_id">;
    article_teams: L<"team_id">;
    article_tournaments: L<"tournament_id">;
    article_tags: { tag: { name: string } }[];
  };
  return {
    ...d,
    categoryIds: d.article_categories.map((x) => x.category_id),
    playerIds: d.article_players.map((x) => x.player_id),
    teamIds: d.article_teams.map((x) => x.team_id),
    tournamentIds: d.article_tournaments.map((x) => x.tournament_id),
    tagNames: d.article_tags.map((x) => x.tag?.name).filter(Boolean),
  };
}

/** Everything the editor's pickers need, in one round trip per table (cached until taxonomy changes). */
async function editorOptionsUncached() {
  const [categories, players, teams, tournaments, tagsWithGroups] = await Promise.all([
    db().from("categories").select("id, name, article_type").eq("active", true).order("sort_order").order("name"),
    db().from("players").select("id, name").order("name"),
    db().from("teams").select("id, name").order("name"),
    db().from("tournaments").select("id, name").order("name"),
    db().from("tags").select("name, tag_group").order("name").limit(1000),
  ]);
  const tags = tagsWithGroups.error ? await db().from("tags").select("name").order("name").limit(1000) : tagsWithGroups;
  type O = { id: string; name: string };
  return {
    categories: ((categories.data ?? []) as (O & { article_type?: string | null })[]).map((c) => ({ ...c, article_type: (c.article_type === "politics" ? "politics" : "cricket") as ArticleType })),
    players: (players.data ?? []) as O[],
    teams: (teams.data ?? []) as O[],
    tournaments: (tournaments.data ?? []) as O[],
    // Plain tags, and tags grouped as politicians / parties / regions (empty until the tag-group migration runs).
    tags: ((tags.data ?? []) as { name: string; tag_group?: string | null }[]).filter((t) => !t.tag_group).map((t) => t.name),
    tagGroups: Object.fromEntries(
      TAG_GROUPS.map((g) => [g, ((tags.data ?? []) as { name: string; tag_group?: string | null }[]).filter((t) => t.tag_group === g).map((t) => t.name)]),
    ) as Record<TagGroup, string[]>,
  };
}
/** Not cached: a category, player or politician added a moment ago must show up in the pickers. */
export const editorOptions = editorOptionsUncached;
export type EditorOptions = Awaited<ReturnType<typeof editorOptionsUncached>>;

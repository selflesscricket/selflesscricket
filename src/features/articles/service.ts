import "server-only";
import { refreshAdmin, refreshArticles, refreshRedirects, refreshTaxonomy } from "@/lib/cache";
import { audit, type Admin } from "@/lib/auth/session";
import { ARTICLE_TYPE_LABELS, isArticleType, type ArticleType } from "@/lib/article-types";
import { sanitizeArticleHtml } from "@/lib/sanitize";
import { TAG_GROUPS, type TagGroup } from "@/lib/tag-groups";
import { db, must } from "@/lib/supabase/server";
import { countWords, htmlToText, readingMinutes, slugify, truncate } from "@/lib/utils";
import { articleInputSchema, publishProblems, type ArticleInput } from "./schema";

export type SaveResult =
  | { ok: true; id: string; slug: string; status: string; publishedAt: string | null; updatedAt: string; created?: Created }
  | { ok: false; error: string; problems?: string[] };

async function uniqueSlug(base: string, excludeId?: string): Promise<string> {
  const root = base || `story-${Date.now().toString(36)}`;
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? root : `${root}-${i + 1}`;
    let q = db().from("articles").select("id").eq("slug", candidate);
    if (excludeId) q = q.neq("id", excludeId);
    const { data } = await q.maybeSingle();
    if (!data) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

async function tagIds(names: string[]): Promise<string[]> {
  const unique = [...new Map(names.map((n) => [slugify(n), n])).entries()].filter(([s]) => s);
  if (!unique.length) return [];
  const { data } = await db()
    .from("tags")
    .upsert(unique.map(([slug, name]) => ({ slug, name })), { onConflict: "slug" })
    .select("id");
  return (data ?? []).map((t: { id: string }) => t.id);
}

type Named = { id: string; name: string };
/** What a save created from typed names, so the editor can swap the names for the new entries. */
export type Created = { players: Named[]; teams: Named[]; tournaments: Named[] };

/**
 * Players, teams or tournaments typed in the editor that aren't in the lists yet. Each is matched by its URL slug
 * (so "Rohit Sharma" and "rohit sharma" are the same) and created when missing, with its normal public page.
 */
async function ensureEntities(table: "players" | "teams" | "tournaments", names: string[]): Promise<Named[]> {
  const wanted = [...new Map(names.map((n) => [slugify(n), n.replace(/\s+/g, " ").trim()])).entries()].filter(([slug]) => slug);
  if (!wanted.length) return [];
  const slugs = wanted.map(([slug]) => slug);
  const find = async () => ((await db().from(table).select("id, name, slug").in("slug", slugs)).data ?? []) as { id: string; name: string; slug: string }[];
  const existing = await find();
  const missing = wanted.filter(([slug]) => !existing.some((p) => p.slug === slug));
  // A clash with a player created at the same moment is fine: the unique slug keeps one, and we read it back.
  if (missing.length) await db().from(table).insert(missing.map(([slug, name]) => ({ slug, name })));
  return (missing.length ? await find() : existing).map(({ id, name }) => ({ id, name }));
}

/** Marks tags as politicians, parties or regions. Returns how many groups had names (0 = nothing to do). */
async function groupTags(groups: Record<TagGroup, string[]>): Promise<number> {
  let n = 0;
  for (const g of TAG_GROUPS) {
    const slugs = [...new Set(groups[g].map((name) => slugify(name)).filter(Boolean))];
    if (!slugs.length) continue;
    n++;
    // Ignored if the tag-group migration hasn't run yet (the tags are still linked as plain tags).
    await db().from("tags").update({ tag_group: g }).in("slug", slugs);
  }
  return n;
}

async function replaceLinks(articleId: string, table: string, column: string, ids: string[]) {
  await db().from(table).delete().eq("article_id", articleId);
  if (ids.length) {
    must(await db().from(table).insert([...new Set(ids)].map((id) => ({ article_id: articleId, [column]: id }))), `links ${table}`);
  }
}

/**
 * Works out an article's type and checks every chosen category belongs to it. The type comes from the editor when
 * given, otherwise from the main category, otherwise it stays what it was (new articles default to Cricket).
 */
export async function resolveArticleType(
  requested: ArticleType | undefined,
  primaryCategoryId: string | null,
  categoryIds: string[],
  current: string | null | undefined,
): Promise<{ ok: true; type: ArticleType } | { ok: false; error: string }> {
  const { data } = categoryIds.length ? await db().from("categories").select("id, name, article_type").in("id", categoryIds) : { data: [] };
  const cats = (data ?? []) as { id: string; name: string; article_type: string | null }[];
  if (cats.length !== categoryIds.length) return { ok: false, error: "That category no longer exists. Pick another one." };
  const primary = cats.find((c) => c.id === primaryCategoryId);
  const type: ArticleType = requested ?? (isArticleType(primary?.article_type) ? primary.article_type : isArticleType(current) ? current : "cricket");
  const wrong = cats.find((c) => (c.article_type ?? "cricket") !== type);
  if (wrong) {
    return { ok: false, error: `“${wrong.name}” is a ${ARTICLE_TYPE_LABELS[isArticleType(wrong.article_type) ? wrong.article_type : "cricket"]} category. Pick a ${ARTICLE_TYPE_LABELS[type]} category for this story.` };
  }
  return { ok: true, type };
}

/**
 * The single write path for articles (manual editor, X import, duplicate). Handles sanitizing,
 * slugs, reading time, status transitions, relations, revisions, redirects and cache refresh.
 */
export async function saveArticle(admin: Admin, raw: ArticleInput): Promise<SaveResult> {
  const parsed = articleInputSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const input = parsed.data;

  const bodyHtml = sanitizeArticleHtml(input.bodyHtml);
  const bodyText = htmlToText(bodyHtml);
  const problems = publishProblems(input, bodyText, /data-x-embed="|data-video="|<img\s/.test(bodyHtml));
  if (problems.length) return { ok: false, error: problems[0], problems };

  const existing = input.id
    ? (await db().from("articles").select("id, slug, status, published_at, updated_at, article_type").eq("id", input.id).maybeSingle()).data
    : null;
  if (input.id && !existing) return { ok: false, error: "This article no longer exists." };

  // Cricket or Politics, checked against the categories here (never trusted from the browser alone).
  const categoryIds = [...new Set([...(input.primaryCategoryId ? [input.primaryCategoryId] : []), ...input.categoryIds])];
  const typed = await resolveArticleType(input.articleType, input.primaryCategoryId ?? null, categoryIds, existing?.article_type);
  if (!typed.ok) return { ok: false, error: typed.error, problems: [typed.error] };
  const articleType = typed.type;

  if (existing && input.baseUpdatedAt && input.intent !== "autosave" && new Date(existing.updated_at).getTime() > new Date(input.baseUpdatedAt).getTime() + 1000) {
    return { ok: false, error: "This article was changed in another window. Reload to get the latest version before saving." };
  }
  // Autosave never touches a live article: half-finished edits must not go public.
  if (input.intent === "autosave" && existing && existing.status !== "draft") {
    return { ok: false, error: "Autosave is paused for published articles. Use Update to save." };
  }

  const title = input.title || "Untitled story";
  const slug = await uniqueSlug(input.slug || slugify(title), existing?.id);
  const words = countWords(bodyText);

  let status = existing?.status ?? "draft";
  let publishedAt: string | null = existing?.published_at ?? null;
  switch (input.intent) {
    case "publish": {
      // Updating a story that is already live keeps its original date; first publication uses "now".
      const alreadyLive =
        !!publishedAt && (existing?.status === "published" || (existing?.status === "scheduled" && new Date(publishedAt).getTime() <= Date.now()));
      status = "published";
      if (!alreadyLive) publishedAt = new Date().toISOString();
      break;
    }
    case "schedule":
      status = "scheduled";
      publishedAt = input.scheduledFor!;
      break;
    case "unpublish":
    case "draft":
      if (input.intent === "unpublish" || status === "archived") status = "draft";
      break;
    case "archive":
      status = "archived";
      break;
  }

  const row = {
    title,
    subtitle: input.subtitle,
    summary: input.summary ?? (bodyText ? truncate(bodyText.replace(/\s+/g, " "), 220) : null),
    slug,
    body_html: bodyHtml,
    body_json: input.bodyJson ?? null,
    body_text: bodyText,
    status,
    published_at: publishedAt,
    primary_category_id: input.primaryCategoryId ?? null,
    hero_media_id: input.heroMediaId ?? null,
    social_media_id: input.socialMediaId ?? null,
    story_type: input.storyType,
    article_type: articleType,
    // A cricket format means nothing on a Politics story.
    cricket_format: articleType === "cricket" ? (input.cricketFormat ?? null) : null,
    seo_title: input.seoTitle,
    seo_description: input.seoDescription,
    canonical_url: input.canonicalUrl,
    source_url: input.sourceUrl,
    source_x_post_id: input.sourceXPostId,
    author_name: input.authorName,
    comments_enabled: input.commentsEnabled,
    word_count: words,
    reading_minutes: readingMinutes(words),
  };

  const result = existing
    ? await db().from("articles").update(row).eq("id", existing.id).select("id, slug, status, published_at, updated_at").single()
    : await db().from("articles").insert(row).select("id, slug, status, published_at, updated_at").single();
  if (result.error) {
    if (result.error.code === "23505" && result.error.message.includes("source_x_post_id")) {
      return { ok: false, error: "An article from this X post already exists." };
    }
    return { ok: false, error: `Could not save: ${result.error.message}` };
  }
  const saved = result.data;

  const [players, teams, tournaments] = await Promise.all([
    ensureEntities("players", input.newPlayerNames),
    ensureEntities("teams", input.newTeamNames),
    ensureEntities("tournaments", input.newTournamentNames),
  ]);
  const created: Created = { players, teams, tournaments };
  const withNew = (ids: string[], extra: Named[]) => [...new Set([...ids, ...extra.map((x) => x.id)])];
  const anyNew = players.length + teams.length + tournaments.length > 0;
  await Promise.all([
    replaceLinks(saved.id, "article_categories", "category_id", categoryIds),
    replaceLinks(saved.id, "article_players", "player_id", withNew(input.playerIds, players)),
    replaceLinks(saved.id, "article_teams", "team_id", withNew(input.teamIds, teams)),
    replaceLinks(saved.id, "article_tournaments", "tournament_id", withNew(input.tournamentIds, tournaments)),
    tagIds([...input.tagNames, ...TAG_GROUPS.flatMap((g) => input.tagGroups[g])]).then((ids) => replaceLinks(saved.id, "article_tags", "tag_id", ids)),
  ]);

  // A live story whose slug changed keeps working at its old URL.
  if (existing && existing.slug !== saved.slug && existing.status !== "draft") {
    await db().from("redirects").upsert({ from_path: `/posts/${existing.slug}`, to_path: `/posts/${saved.slug}`, status_code: 301 }, { onConflict: "from_path" });
    await db().from("redirects").delete().eq("from_path", `/posts/${saved.slug}`);
    refreshRedirects();
  }

  if (input.intent !== "autosave") {
    await db().from("article_revisions").insert({ article_id: saved.id, title, body_html: bodyHtml, admin_id: admin.id });
    await audit(admin.id, `article.${input.intent}`, "article", saved.id, { title, status });
  }

  // Drafts aren't public, so a draft-to-draft save only refreshes the panel.
  if (status !== "draft" || existing?.status !== "draft" || anyNew) refreshArticles(saved.slug, existing?.slug);
  else refreshAdmin();
  // Politicians, parties and regions: put their tags in the right Browse group.
  const grouped = await groupTags(input.tagGroups);
  // New players, teams, tournaments and grouped tags also appear in their lists, pickers and menus.
  if (anyNew || grouped) refreshTaxonomy();
  return { ok: true, id: saved.id, slug: saved.slug, status: saved.status, publishedAt: saved.published_at, updatedAt: saved.updated_at, created };
}

/** Bulk status change. Returns how many were skipped (publishing follows the same rules as the editor). */
export async function setArticlesStatus(admin: Admin, ids: string[], action: "publish" | "unpublish" | "archive" | "delete"): Promise<{ skipped: number }> {
  if (!ids.length) return { skipped: 0 };
  if (action === "delete") {
    const { data } = await db().from("articles").delete().in("id", ids).select("slug");
    await audit(admin.id, "article.delete", "article", ids.join(","), { count: data?.length ?? 0 });
    refreshArticles(...((data ?? []) as { slug: string }[]).map((r) => r.slug));
    return { skipped: 0 };
  }
  let skipped = 0;
  if (action === "publish") {
    // Same rule as the editor: a story needs a category to go live.
    const { data: ready } = await db().from("articles").select("id").in("id", ids).not("primary_category_id", "is", null);
    const readyIds = (ready ?? []).map((r: { id: string }) => r.id);
    skipped = ids.length - readyIds.length;
    // Drafts get "now" as their date; already-dated stories keep theirs.
    const now = new Date().toISOString();
    if (readyIds.length) {
      await db().from("articles").update({ status: "published", published_at: now }).in("id", readyIds).is("published_at", null);
      await db().from("articles").update({ status: "published" }).in("id", readyIds).not("published_at", "is", null);
    }
  } else {
    await db().from("articles").update({ status: action === "archive" ? "archived" : "draft" }).in("id", ids);
  }
  await audit(admin.id, `article.bulk_${action}`, "article", ids.join(","));
  const { data: changed } = await db().from("articles").select("slug").in("id", ids);
  refreshArticles(...((changed ?? []) as { slug: string }[]).map((r) => r.slug));
  return { skipped };
}

export async function duplicateArticle(admin: Admin, id: string): Promise<string> {
  const { data: a } = await db()
    .from("articles")
    .select("*, article_categories(category_id), article_players(player_id), article_teams(team_id), article_tournaments(tournament_id), article_tags(tag:tags(name))")
    .eq("id", id)
    .single();
  if (!a) throw new Error("Article not found");
  const result = await saveArticle(admin, {
    title: `${a.title} (copy)`,
    subtitle: a.subtitle,
    summary: a.summary,
    bodyHtml: a.body_html,
    bodyJson: a.body_json,
    primaryCategoryId: a.primary_category_id,
    categoryIds: a.article_categories.map((x: { category_id: string }) => x.category_id),
    playerIds: a.article_players.map((x: { player_id: string }) => x.player_id),
    teamIds: a.article_teams.map((x: { team_id: string }) => x.team_id),
    tournamentIds: a.article_tournaments.map((x: { tournament_id: string }) => x.tournament_id),
    tagNames: a.article_tags.map((x: { tag: { name: string } }) => x.tag.name),
    storyType: a.story_type,
    cricketFormat: a.cricket_format,
    heroMediaId: a.hero_media_id,
    authorName: a.author_name,
    intent: "draft",
  });
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

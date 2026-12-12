import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { purgePages } from "@/lib/cdn";

/**
 * Public reads are cached; the database is far away (~1 s per round trip), so readers should almost never
 * wait on it. Changes clear only what they affect, so the rest of the site stays ready to serve:
 *   CONTENT_TAG   story lists (home, categories, search, entity pages)
 *   TAXONOMY_TAG  categories, players, teams, tournaments, tags (used by the header/footer on every page)
 *   article:<slug>, comments:<articleId>  one story page and its comments
 * Story pages deliberately avoid CONTENT_TAG (their sidebars refresh on a timer), so saving one story or
 * posting a comment doesn't make every other story rebuild on its next visit.
 */
/**
 * Safety-net refresh for public data, in seconds. Edits refresh what they change immediately (tags below), and
 * Trending is recomputed every 15 minutes, so a longer window costs nothing and lets the CDN serve cached pages.
 */
export const PUBLIC_REVALIDATE = 900;

export const CONTENT_TAG = "content";
export const TAXONOMY_TAG = "taxonomy";
export const ARTICLES_TAG = "articles";
/** The admin-managed redirects table (lookups for unknown addresses are cached too). */
export const REDIRECTS_TAG = "redirects";
export const articleTag = (slug: string) => `article:${slug}`;
export const commentsTag = (articleId: string) => `comments:${articleId}`;

export function cached<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string, revalidate = PUBLIC_REVALIDATE): (...args: A) => Promise<R> {
  return unstable_cache(fn, [key], { tags: [CONTENT_TAG], revalidate });
}

/** Cached under tags derived from the arguments (e.g. one story's slug). */
export function cachedBy<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string, tags: (...args: A) => string[], revalidate = PUBLIC_REVALIDATE): (...args: A) => Promise<R> {
  return (...args: A) => unstable_cache(() => fn(...args), [key, ...args.map((a) => JSON.stringify(a))], { tags: tags(...args), revalidate })();
}

/** Cached under one fixed tag other than CONTENT_TAG. */
export function cachedTag<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string, tag: string, revalidate = PUBLIC_REVALIDATE): (...args: A) => Promise<R> {
  return unstable_cache(fn, [key], { tags: [tag], revalidate });
}

/** Refreshed on a timer only (story-page sidebars), never by a save. */
export function cachedTimed<A extends unknown[], R>(fn: (...args: A) => Promise<R>, key: string, revalidate = PUBLIC_REVALIDATE): (...args: A) => Promise<R> {
  return unstable_cache(fn, [key], { revalidate });
}

/** Admin-only views (article list, dashboard). Cleared by any refresh below and by refreshAdmin(). */
export const ADMIN_TAG = "admin";

/** Admin-only reads are not cached: the panel must always show what was just saved. (Kept as a wrapper for callers.) */
export function cachedAdmin<A extends unknown[], R>(fn: (...args: A) => Promise<R>, _key: string, _revalidate?: number): (...args: A) => Promise<R> {
  void _key;
  void _revalidate;
  return fn;
}

/** Call after changes only the panel shows (draft saves, inquiries), without clearing the public site's cache. */
export function refreshAdmin() {
  revalidateTag(ADMIN_TAG);
}

/** Story lists changed (homepage layout, a story's position in lists). Also clears the admin views. */
export function refreshSite() {
  purgePages();
  revalidateTag(CONTENT_TAG);
}

/** One or more stories changed: their pages plus every list. */
export function refreshArticles(...slugs: (string | null | undefined)[]) {
  refreshSite();
  for (const s of new Set(slugs.filter(Boolean) as string[])) revalidateTag(articleTag(s));
}

/**
 * A new or moderated comment: only that story's data. The edge page cache is left alone (clearing it would make every
 * page on the site rebuild): story pages load their comments live on every visit anyway.
 */
export function refreshComments(articleId: string, slug?: string | null) {
  revalidateTag(commentsTag(articleId));
  if (slug) revalidateTag(articleTag(slug));
  refreshAdmin();
}

/** Players, teams, tournaments or tags were added: their lists, pickers and menus. */
export function refreshTaxonomy() {
  purgePages();
  revalidateTag(TAXONOMY_TAG);
  revalidateTag(CONTENT_TAG);
}

/** A redirect was added, changed or removed (including the automatic one when a live story's address changes). */
export function refreshRedirects() {
  revalidateTag(REDIRECTS_TAG);
}

/** Rare, wide changes (categories/players renamed, an image replaced): every page. */
export function refreshEverything() {
  purgePages();
  revalidateTag(REDIRECTS_TAG);
  revalidateTag(CONTENT_TAG);
  revalidateTag(TAXONOMY_TAG);
  revalidateTag(ARTICLES_TAG);
  revalidatePath("/", "layout");
}

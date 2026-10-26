import "server-only";
import type { ArticleType } from "@/lib/article-types";
import { saveArticle } from "@/features/articles/service";
import { importRemoteImage } from "@/features/media/service";
import { getSettings } from "@/features/settings/queries";
import type { Admin } from "@/lib/auth/session";
import { uploadVideoFromUrl, videoUrls } from "@/lib/cloudinary";
import { textToHtml } from "@/lib/sanitize";
import { db } from "@/lib/supabase/server";
import { truncate } from "@/lib/utils";
import type { MediaItem } from "@/features/media/service";
import { getPost, getPostViaOEmbed, getPostViaSyndication, getUser, getUserPosts, parsePostUrl, XError, type XPost } from "@/lib/x";

export type ImportJob = {
  id: string;
  kind: "account" | "archive";
  handle: string;
  status: "pending" | "running" | "completed" | "failed" | "limited";
  pages_fetched: number;
  fetched_count: number;
  more_available: boolean;
  last_error: string | null;
  created_at: string;
  updated_at: string;
};

export type StoredPost = {
  id: string;
  author_handle: string;
  text: string;
  posted_at: string | null;
  url: string;
  media: XPost["media"];
  import_status: "available" | "imported" | "skipped" | "failed";
  article_id: string | null;
  error: string | null;
};

const JOB_COLUMNS = "id, kind, handle, status, pages_fetched, fetched_count, more_available, last_error, created_at, updated_at";

function toRow(p: XPost, jobId: string | null) {
  return { id: p.id, job_id: jobId, author_handle: p.authorHandle, text: p.text, posted_at: p.createdAt, url: p.url, media: p.media };
}

/** Stores posts; existing rows keep their import status, so re-fetching never re-imports. */
async function storePosts(posts: XPost[], jobId: string | null): Promise<number> {
  if (!posts.length) return 0;
  const ids = posts.map((p) => p.id);
  const { data: known } = await db().from("x_posts").select("id").in("id", ids);
  const knownIds = new Set((known ?? []).map((k: { id: string }) => k.id));
  const fresh = posts.filter((p) => !knownIds.has(p.id)).map((p) => toRow(p, jobId));
  if (fresh.length) {
    const { error } = await db().from("x_posts").insert(fresh);
    if (error) throw new Error(`store posts: ${error.message}`);
  }
  return fresh.length;
}

type JobRow = ImportJob & { x_user_id: string; next_token: string | null };

/** The tracking row for the saved account (created on first use). Holds the cursor for older posts. */
async function accountJob(admin: Admin, handle: string): Promise<JobRow> {
  const { data: existing } = await db().from("x_import_jobs").select("*").eq("kind", "account").ilike("handle", handle).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (existing?.x_user_id) return existing as JobRow;
  const user = await getUser(handle);
  const { data, error } = await db()
    .from("x_import_jobs")
    .insert({ kind: "account", handle: user.username, x_user_id: user.id, status: "pending", created_by: admin.id })
    .select("*")
    .single();
  if (error) throw new Error(error.message);
  return data as JobRow;
}

export type SyncResult = { newPosts: number; checkedAt: string; moreOlder: boolean; skipped: boolean };

/**
 * Pulls the account's newest posts (one X request, newest 100) into the selection list. Runs every time the
 * Import page opens, but at most every 10 minutes unless forced, to stay within X's rate limits and costs.
 */
export async function syncNewest(admin: Admin, handle: string, force = false): Promise<SyncResult> {
  const job = await accountJob(admin, handle);
  const last = new Date(job.updated_at).getTime();
  if (!force && job.pages_fetched > 0 && Date.now() - last < 10 * 60_000) {
    return { newPosts: 0, checkedAt: job.updated_at, moreOlder: job.more_available, skipped: true };
  }
  const first = job.pages_fetched === 0;
  // After the first load, ask X only for posts newer than the newest one we have, so a check with nothing
  // new costs (almost) nothing. Up to 5 pages are followed if a lot was posted since the last check.
  const { data: newest } = first
    ? { data: null }
    : await db().from("x_posts").select("id").ilike("author_handle", job.handle).order("posted_at", { ascending: false, nullsFirst: false }).limit(1).maybeSingle();
  const sinceId = (newest as { id: string } | null)?.id ?? null;
  let page = await getUserPosts(job.x_user_id, job.handle, null, sinceId);
  let newPosts = await storePosts(page.posts, job.id);
  const firstNextToken = page.nextToken;
  for (let i = 1; sinceId && page.nextToken && i < 5; i++) {
    page = await getUserPosts(job.x_user_id, job.handle, page.nextToken, sinceId);
    newPosts += await storePosts(page.posts, job.id);
  }
  const { data } = await db()
    .from("x_import_jobs")
    .update({
      // The older-posts cursor is set once, from the first page; later syncs only add new posts on top.
      next_token: first ? firstNextToken : job.next_token,
      more_available: first ? Boolean(firstNextToken) : job.more_available,
      pages_fetched: job.pages_fetched + (first ? 1 : 0),
      fetched_count: job.fetched_count + newPosts,
      status: "running",
      last_error: null,
    })
    .eq("id", job.id)
    .select("updated_at, more_available")
    .single();
  return { newPosts, checkedAt: data?.updated_at ?? new Date().toISOString(), moreOlder: Boolean(data?.more_available), skipped: false };
}

/** Next page of older posts for the saved account. */
export async function loadOlder(admin: Admin, handle: string): Promise<{ added: number; moreOlder: boolean; error?: string }> {
  const job = await accountJob(admin, handle);
  if (!job.more_available || !job.next_token) return { added: 0, moreOlder: false };
  const before = job.fetched_count;
  const after = await fetchNextPage(job.id);
  return { added: after.fetched_count - before, moreOlder: after.more_available, error: after.last_error ?? undefined };
}

/**
 * Fetches the next page for a job. Each call does one X request, so a long import is a series of
 * short, resumable steps; the cursor is saved after every page.
 */
export async function fetchNextPage(jobId: string): Promise<ImportJob> {
  const { data: job } = await db().from("x_import_jobs").select("*").eq("id", jobId).single();
  if (!job) throw new Error("Import not found.");
  if (job.status === "completed" || job.kind !== "account") return job as ImportJob;

  await db().from("x_import_jobs").update({ status: "running", last_error: null }).eq("id", jobId);
  try {
    const page = await getUserPosts(job.x_user_id, job.handle, job.next_token);
    const added = await storePosts(page.posts, jobId);
    const done = !page.nextToken;
    const { data } = await db()
      .from("x_import_jobs")
      .update({
        next_token: page.nextToken,
        pages_fetched: job.pages_fetched + 1,
        fetched_count: job.fetched_count + added,
        more_available: !done,
        status: done ? "completed" : "running",
      })
      .eq("id", jobId)
      .select(JOB_COLUMNS)
      .single();
    return data as ImportJob;
  } catch (err) {
    const limited = err instanceof XError && err.kind === "rate_limited";
    const message = err instanceof Error ? err.message : "Unknown error";
    const { data } = await db()
      .from("x_import_jobs")
      .update({ status: limited ? "limited" : "failed", last_error: message })
      .eq("id", jobId)
      .select(JOB_COLUMNS)
      .single();
    return data as ImportJob;
  }
}

export async function listPosts(opts: { handle?: string; q?: string; status?: string; page: number; size?: number }) {
  const size = opts.size ?? 30;
  let q = db().from("x_posts").select("id, author_handle, text, posted_at, url, media, import_status, article_id, error", { count: "exact" });
  if (opts.handle) q = q.ilike("author_handle", opts.handle);
  if (opts.q) q = q.textSearch("search", opts.q, { type: "websearch", config: "english" });
  // Posts whose import failed stay in the "new" list so they can be retried.
  if (opts.status === "available") q = q.in("import_status", ["available", "failed"]);
  else if (opts.status) q = q.eq("import_status", opts.status);
  const { data, count } = await q.order("posted_at", { ascending: false, nullsFirst: false }).range((opts.page - 1) * size, opts.page * size - 1);
  return { items: (data ?? []) as StoredPost[], total: count ?? 0, pages: Math.max(1, Math.ceil((count ?? 0) / size)) };
}

/** First sentence (or line) of the post, cleaned up, as a starting headline. */
/** A post's headline; a post with no text (just a video or photo) is named after its media and author. */
export function postTitle(post: Pick<StoredPost, "text" | "media" | "author_handle">): string {
  const t = headlineFrom(post.text ?? "");
  if (t !== "Untitled story") return t;
  const kind = (post.media ?? []).some((m) => m.type === "video" || m.type === "animated_gif") ? "Video" : (post.media ?? []).length ? "Photo" : "Post";
  return post.author_handle ? `${kind} from @${post.author_handle}` : t;
}

export function headlineFrom(text: string): string {
  const clean = text
    .replace(/https?:\/\/\S+/g, "")
    .replace(/(\s#\w+)+\s*$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // A post that opens with a bulleted line shouldn't give a headline starting with "- ".
  const first = (clean.split(/(?<=[.!?])\s|\n/)[0] ?? clean).replace(/^[-–—•*·]+\s*/, "");
  return truncate(first || "Untitled story", 110);
}

export type ImportOutcome = { id: string; status: "imported" | "skipped" | "failed"; articleId?: string; message?: string };

/**
 * Creates articles from stored posts. Already-imported posts are skipped, so retrying is always safe.
 * The "X posts" toggle (settings.xImport.storePosts) decides what is kept:
 *   on  — full article: post text becomes the body; photos and video are copied into our storage
 *   off — embed only: the article body is just the official X embed; no text, photos or video are stored
 *         (the post's copy in the import library is cleared once the article exists)
 */
export async function importPosts(
  admin: Admin,
  postIds: string[],
  opts: {
    articleType?: ArticleType;
    categoryId?: string | null;
    coverMediaId?: string | null;
    /** Players/teams or politicians/parties/regions chosen in the panel (same for every post in the batch). */
    details?: { playerIds?: string[]; newPlayerNames?: string[]; teamIds?: string[]; newTeamNames?: string[]; tagGroups?: Partial<Record<"politician" | "party" | "region", string[]>> };
    publish: boolean;
    mode: "article" | "embed";
  },
): Promise<ImportOutcome[]> {
  const { xImport } = await getSettings();
  const embedOnly = !xImport.storePosts;
  const { data } = await db().from("x_posts").select("*").in("id", postIds);
  const posts = (data ?? []) as StoredPost[];
  const out: ImportOutcome[] = [];
  for (const post of posts) {
    const { data: existing } = await db().from("articles").select("id").eq("source_x_post_id", post.id).maybeSingle();
    if (existing) {
      await db().from("x_posts").update({ import_status: "imported", article_id: existing.id, error: null }).eq("id", post.id);
      out.push({ id: post.id, status: "skipped", articleId: existing.id, message: "Already imported" });
      continue;
    }
    try {
      // Store mode copies the post's photos and video to Cloudinary: the first photo (or the video's thumbnail)
      // becomes the cover, and they appear in the story with the site's own video player.
      // Embed-only mode stores nothing: the official X embed shows the post with its own photos and video.
      // Embed-only mode still copies one image, the post's photo or video thumbnail, as the story's cover
      // (unless the admin picked their own cover).
      const media = embedOnly
        ? { hero: opts.coverMediaId ? null : await tweetCover(post), html: "", hasMedia: false }
        : await tweetMedia(post);
      const embed = xEmbedHtml(post.url, media.hasMedia);
      const text = textToHtml(post.text);
      const body = embedOnly ? `${embed}${media.html}` : opts.mode === "embed" ? `${text}${embed}${media.html}` : `${text}${media.html}`;
      const heroId = opts.coverMediaId ?? media.hero?.id ?? null;
      const result = await saveArticle(admin, {
        title: postTitle(post),
        bodyHtml: body,
        // Checked against the category in saveArticle: a mismatch fails the import instead of saving it.
        articleType: opts.articleType,
        primaryCategoryId: opts.categoryId ?? null,
        playerIds: opts.details?.playerIds ?? [],
        newPlayerNames: opts.details?.newPlayerNames ?? [],
        teamIds: opts.details?.teamIds ?? [],
        newTeamNames: opts.details?.newTeamNames ?? [],
        tagGroups: { politician: [], party: [], region: [], ...opts.details?.tagGroups },
        heroMediaId: heroId,
        sourceUrl: post.url,
        sourceXPostId: post.id,
        intent: opts.publish ? "publish" : "draft",
      });
      if (!result.ok) throw new Error(result.error);
      // Keep the original post date so imported history stays in the right order.
      // (Never later than now: the public embed gives only a date, which can land in the future and hide the story.)
      if (opts.publish && post.posted_at && new Date(post.posted_at).getTime() < Date.now()) {
        await db().from("articles").update({ published_at: post.posted_at }).eq("id", result.id);
      }
      await db()
        .from("x_posts")
        .update({ import_status: "imported", article_id: result.id, error: null, ...(embedOnly ? { text: "", media: [] } : {}) })
        .eq("id", post.id);
      out.push({ id: post.id, status: "imported", articleId: result.id });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Import failed";
      await db().from("x_posts").update({ import_status: "failed", error: message }).eq("id", post.id);
      out.push({ id: post.id, status: "failed", message });
    }
  }
  for (const id of postIds) if (!posts.some((p) => p.id === id)) out.push({ id, status: "failed", message: "Post not found in the library" });
  return out;
}

const escAttr = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

/** The official X embed; when we show the post's photos/video ourselves, the embed's own copies are hidden. */
export function xEmbedHtml(url: string, hideMedia: boolean) {
  return `<div data-x-embed="${escAttr(url)}"${hideMedia ? ' data-media="hidden"' : ""}></div>`;
}

/** Just the cover: the post's first photo, else its video thumbnail (copied to our media storage). */
export async function tweetCover(post: Pick<XPost, "id" | "text" | "media">): Promise<MediaItem | null> {
  const alt = headlineFrom(post.text);
  const media = post.media ?? [];
  const i = Math.max(0, media.findIndex((m) => m.type === "photo"));
  const m = media[i];
  if (!m) return null;
  try {
    if (m.type === "photo" && m.url && /^https:\/\/pbs\.twimg\.com\//.test(m.url)) return await importRemoteImage(`${m.url}?name=large`, `x/${post.id}-${i}`, m.alt || alt);
    if (m.previewUrl && /^https:\/\/pbs\.twimg\.com\//.test(m.previewUrl)) return await importRemoteImage(m.previewUrl, `x/${post.id}-${i}-thumb`, alt);
  } catch (err) {
    console.error("x cover import failed", post.id, err instanceof Error ? err.message : err);
  }
  return null;
}

/**
 * Copies a post's photos and videos to our media storage.
 * Returns the cover (first photo, else the first video's thumbnail) and the HTML to place in the story.
 */
export async function tweetMedia(post: Pick<XPost, "id" | "text" | "media">): Promise<{ hero: MediaItem | null; heroHtml: string; html: string; hasMedia: boolean }> {
  const alt = headlineFrom(post.text);
  let hero: MediaItem | null = null;
  const parts = await Promise.all(
    (post.media ?? []).map(async (m, i): Promise<{ html: string; cover: MediaItem | null; photo: boolean }> => {
      try {
        if (m.type === "photo" && m.url && /^https:\/\/pbs\.twimg\.com\//.test(m.url)) {
          const img = await importRemoteImage(`${m.url}?name=large`, `x/${post.id}-${i}`, m.alt || alt);
          return { html: img ? `<img src="${escAttr(img.url)}" alt="${escAttr(img.alt ?? "")}">` : "", cover: img, photo: true };
        }
        const thumb = m.previewUrl && /^https:\/\/pbs\.twimg\.com\//.test(m.previewUrl) ? await importRemoteImage(m.previewUrl, `x/${post.id}-${i}-thumb`, alt) : null;
        if (m.videoUrl && /^https:\/\/video\.twimg\.com\//.test(m.videoUrl)) {
          const { src, poster } = videoUrls(await uploadVideoFromUrl(m.videoUrl, `x-${post.id}-${i}`));
          // X's "GIFs" are short silent videos: they loop on their own like a GIF instead of showing a player.
          const loop = m.type === "animated_gif" ? ' data-loop="1"' : "";
          return { html: `<div data-video="${escAttr(src)}" data-poster="${escAttr(poster)}"${loop}></div>`, cover: thumb, photo: false };
        }
        return { html: "", cover: thumb, photo: false };
      } catch (err) {
        console.error("x media import failed", post.id, err instanceof Error ? err.message : err);
        return { html: "", cover: null, photo: false };
      }
    }),
  );
  const coverPart = parts.find((p) => p.photo && p.cover) ?? parts.find((p) => p.cover);
  hero = coverPart?.cover ?? null;
  // The cover photo is shown at the top of the story, so it is not repeated in the body (a video stays: its thumbnail is the cover).
  const inBody = parts.filter((p) => !(p === coverPart && p.photo));
  return {
    hero,
    heroHtml: coverPart?.photo ? coverPart.html : "",
    html: inBody.map((p) => p.html).join(""),
    hasMedia: parts.some((p) => p.html || p.cover),
  };
}

/** One post by link: the official API when connected, else X's public embed data, else oEmbed (text only). */
export async function fetchPostByUrl(url: string): Promise<{ post: XPost; source: "api" | "oembed" }> {
  const parsed = parsePostUrl(url);
  if (!parsed) throw new XError("not_found", "Paste a post link like https://x.com/username/status/1234567890.");
  try {
    return { post: await getPost(parsed.id), source: "api" };
  } catch (err) {
    if (!(err instanceof XError) || !["not_configured", "forbidden", "rate_limited", "unauthorized"].includes(err.kind)) throw err;
  }
  try {
    return { post: await getPostViaSyndication(url), source: "oembed" };
  } catch (err) {
    if (err instanceof XError && err.kind === "not_found") throw err;
    return { post: await getPostViaOEmbed(url), source: "oembed" };
  }
}

/** Fetches one post by URL into the import library. */
export async function fetchSinglePost(url: string): Promise<{ post: StoredPost; source: "api" | "oembed"; existingArticleId: string | null }> {
  const { post, source } = await fetchPostByUrl(url);
  await storePosts([post], null);
  // Refresh a copy fetched earlier (possibly without media) unless it is already a story.
  await db().from("x_posts").update({ text: post.text, media: post.media, posted_at: post.createdAt, url: post.url, author_handle: post.authorHandle }).eq("id", post.id).neq("import_status", "imported");
  const { data } = await db().from("x_posts").select("*").eq("id", post.id).single();
  const { data: art } = await db().from("articles").select("id").eq("source_x_post_id", post.id).maybeSingle();
  return { post: data as StoredPost, source, existingArticleId: art?.id ?? null };
}

export async function postStats(handle?: string) {
  const counts = await Promise.all(
    (["available", "imported", "skipped", "failed"] as const).map(async (s) => {
      let q = db().from("x_posts").select("id", { count: "exact", head: true }).eq("import_status", s);
      if (handle) q = q.ilike("author_handle", handle);
      return [s, (await q).count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<"available" | "imported" | "skipped" | "failed", number>;
}

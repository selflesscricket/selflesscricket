"use server";

import { z } from "zod";
import { ARTICLE_TYPES, type ArticleType } from "@/lib/article-types";
import { audit, requireAdmin } from "@/lib/auth/session";
import { saveSettingAction } from "@/features/settings/actions";
import { getSettings, type Settings } from "@/features/settings/queries";
import { db } from "@/lib/supabase/server";
import { deleteSecret, secretInfo, setSecret } from "@/lib/secrets";
import { parseAccountUrl, verifyToken, xToken } from "@/lib/x";
import type { MediaItem } from "@/features/media/service";
import { fetchPostByUrl, fetchSinglePost, importPosts, listPosts, loadOlder, postStats, syncNewest, tweetMedia, type ImportOutcome, type StoredPost, type SyncResult } from "./service";

type Fail = { ok: false; error: string };
const fail = (err: unknown): Fail => ({ ok: false, error: err instanceof Error ? err.message : "Something went wrong." });

/** Changes part of the X settings (account, default category, save-vs-embed) without touching the rest. */
export async function saveXImportAction(patch: Partial<Settings["xImport"]>): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const { xImport } = await getSettings();
  return saveSettingAction("xImport", { ...xImport, ...patch });
}

/** Saves the account to import from. Accepts a profile link, @handle or plain username. */
export async function saveXAccountAction(input: string): Promise<{ ok: true; handle: string } | Fail> {
  const admin = await requireAdmin();
  const handle = input.trim() ? parseAccountUrl(input) : "";
  if (handle === null) return { ok: false, error: "Paste the account link, like https://x.com/selflesscricket" };
  const r = await saveXImportAction({ account: handle });
  if (!r.ok) return { ok: false, error: r.error ?? "Could not save." };
  await audit(admin.id, "x.account_set", "settings", handle);
  return { ok: true, handle };
}

/** Fetches new posts from the saved account (throttled to once per 10 minutes unless forced). */
export async function syncAccountAction(force = false): Promise<({ ok: true } & SyncResult) | Fail> {
  const admin = await requireAdmin();
  const { xImport } = await getSettings();
  if (!xImport.account) return { ok: false, error: "Add your X account first." };
  if (!(await xToken())) return { ok: false, error: "The X API is not connected yet, so posts can't be fetched automatically." };
  try {
    return { ok: true, ...(await syncNewest(admin, xImport.account, force)) };
  } catch (err) {
    return fail(err);
  }
}

export async function loadOlderAction(): Promise<{ ok: true; added: number; moreOlder: boolean; error?: string } | Fail> {
  const admin = await requireAdmin();
  const { xImport } = await getSettings();
  if (!xImport.account || !(await xToken())) return { ok: false, error: "X account or API not connected." };
  try {
    return { ok: true, ...(await loadOlder(admin, xImport.account)) };
  } catch (err) {
    return fail(err);
  }
}

export async function listPostsAction(opts: { q?: string; status?: string; page?: number }) {
  await requireAdmin();
  const { xImport } = await getSettings();
  const handle = xImport.account || undefined;
  const [list, stats] = await Promise.all([listPosts({ ...opts, handle, page: Math.max(1, opts.page ?? 1) }), postStats(handle)]);
  return { ...list, stats };
}

/** Players/teams (Cricket) or politicians/parties/regions (Politics) chosen while importing. Names = new entries. */
const names = (max: number) => z.array(z.string().trim().min(1).max(80)).max(max).default([]);
const importDetailsSchema = z.object({
  playerIds: z.array(z.string().uuid()).max(30).default([]),
  newPlayerNames: names(10),
  teamIds: z.array(z.string().uuid()).max(20).default([]),
  newTeamNames: names(10),
  tagGroups: z.object({ politician: names(15), party: names(10), region: names(10) }).default({ politician: [], party: [], region: [] }),
});
export type ImportDetails = z.input<typeof importDetailsSchema>;

const importSchema = z.object({
  postIds: z.array(z.string().regex(/^\d{5,25}$/)).min(1).max(10),
  articleType: z.enum(ARTICLE_TYPES).optional(),
  categoryId: z.string().uuid().nullable().optional(),
  /** Optional cover chosen in the panel; otherwise the post's own photo/thumbnail is used. */
  coverMediaId: z.string().uuid().nullable().optional(),
  details: importDetailsSchema.optional(),
  publish: z.boolean().default(false),
});

/** Creates articles from up to 10 posts per call; the UI sends batches so progress is visible. */
export async function importPostsAction(input: z.input<typeof importSchema>): Promise<{ ok: true; results: ImportOutcome[] } | Fail> {
  const admin = await requireAdmin();
  const parsed = importSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Select between 1 and 10 posts per batch." };
  if (parsed.data.publish && !parsed.data.categoryId) return { ok: false, error: "Pick a category to publish." };
  if (parsed.data.categoryId) await saveXImportAction({ defaultCategoryId: parsed.data.categoryId });
  const results = await importPosts(admin, parsed.data.postIds, { ...parsed.data, mode: "article" });
  await audit(admin.id, "x.import_batch", "x_posts", undefined, { count: results.length, imported: results.filter((r) => r.status === "imported").length });
  return { ok: true, results };
}

export async function fetchSinglePostAction(url: string): Promise<{ ok: true; post: StoredPost; source: "api" | "oembed"; existingArticleId: string | null } | Fail> {
  await requireAdmin();
  try {
    return { ok: true, ...(await fetchSinglePost(url)) };
  } catch (err) {
    return fail(err);
  }
}

/** One post → one article, published or saved as a draft. */
export async function createArticleFromPostAction(input: { postId: string; publish: boolean; articleType?: ArticleType; categoryId?: string | null; coverMediaId?: string | null; details?: ImportDetails }): Promise<{ ok: true; articleId: string } | Fail> {
  const admin = await requireAdmin();
  const coverMediaId = z.string().uuid().nullable().optional().parse(input.coverMediaId);
  const details = importDetailsSchema.optional().parse(input.details);
  const articleType = z.enum(ARTICLE_TYPES).optional().parse(input.articleType);
  const postId = z.string().regex(/^\d+$/).parse(input.postId);
  if (input.publish && !input.categoryId) return { ok: false, error: "Pick a category to publish." };
  if (input.categoryId) await saveXImportAction({ defaultCategoryId: input.categoryId });
  const [result] = await importPosts(admin, [postId], { publish: input.publish, articleType, categoryId: input.categoryId ?? null, coverMediaId: coverMediaId ?? null, details, mode: "article" });
  if (!result?.articleId) return { ok: false, error: result?.message ?? "Could not create the article." };
  return { ok: true, articleId: result.articleId };
}

/** Used by the page to show when the account was last checked. */
export async function accountStatusAction(): Promise<{ checkedAt: string | null; moreOlder: boolean }> {
  await requireAdmin();
  const { xImport } = await getSettings();
  if (!xImport.account) return { checkedAt: null, moreOlder: false };
  const { data } = await db().from("x_import_jobs").select("updated_at, more_available, pages_fetched").eq("kind", "account").ilike("handle", xImport.account).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return { checkedAt: data?.pages_fetched ? data.updated_at : null, moreOlder: Boolean(data?.more_available) };
}

/** "Embed X post" in the article editor: the embed plus the post's photos/video copied in, and a cover suggestion. */
export async function tweetEmbedAction(url: string): Promise<{ ok: true; url: string; hideMedia: boolean; html: string; heroHtml: string; hero: MediaItem | null } | Fail> {
  await requireAdmin();
  try {
    const { post } = await fetchPostByUrl(url);
    // With "Save X posts" off, nothing from X is stored: just the embed, which shows its own photos/video.
    const { xImport } = await getSettings();
    if (!xImport.storePosts) return { ok: true, url: post.url, hideMedia: false, html: "", heroHtml: "", hero: null };
    const media = await tweetMedia(post);
    return { ok: true, url: post.url, hideMedia: media.hasMedia, html: media.html, heroHtml: media.heroHtml, hero: media.hero };
  } catch (err) {
    return fail(err);
  }
}

export type XTokenStatus = { source: "panel" | "server" | null; last4: string | null; savedAt: string | null };

export async function xTokenStatus(): Promise<XTokenStatus> {
  // Exported from a server-actions file, so it is callable from the browser: it must check the session itself.
  await requireAdmin();
  const info = await secretInfo("x_bearer_token");
  if (info) return { source: "panel", last4: info.last4, savedAt: info.savedAt };
  return process.env.X_BEARER_TOKEN ? { source: "server", last4: process.env.X_BEARER_TOKEN.slice(-4), savedAt: null } : { source: null, last4: null, savedAt: null };
}

/** Checks the token with X, then stores it encrypted (AES-256-GCM). The token is never sent back to the browser. */
export async function saveXTokenAction(input: string): Promise<{ ok: true; status: XTokenStatus; warning?: string } | Fail> {
  const admin = await requireAdmin();
  // Kept exactly as copied: X bearer tokens contain percent-encoded characters (%2B, %3D) that must not be decoded.
  const token = input.trim().replace(/^Bearer\s+/i, "").replace(/\s+/g, "");
  if (!/^[A-Za-z0-9%=+/_.-]{40,600}$/.test(token)) return { ok: false, error: "That doesn't look like an X bearer token. Copy the full Bearer Token from developer.x.com → your app → Keys and tokens." };
  const { xImport } = await getSettings();
  const check = await verifyToken(token, xImport.account || "X");
  if (!check.ok && check.kind === "unauthorized") return { ok: false, error: check.error };
  try {
    await setSecret("x_bearer_token", token, admin.id);
  } catch (err) {
    return fail(err);
  }
  await audit(admin.id, "x.token_saved", "settings");
  return { ok: true, status: await xTokenStatus(), warning: check.ok ? undefined : `Saved. Note: ${check.error}` };
}

export async function removeXTokenAction(): Promise<{ ok: true; status: XTokenStatus }> {
  const admin = await requireAdmin();
  await deleteSecret("x_bearer_token");
  await audit(admin.id, "x.token_removed", "settings");
  return { ok: true, status: await xTokenStatus() };
}

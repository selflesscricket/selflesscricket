import "server-only";
import { getSecret } from "@/lib/secrets";

/**
 * Minimal client for the official X API v2 (app-only bearer token).
 * Endpoints used:
 *   GET /2/users/by/username/:username
 *   GET /2/users/:id/tweets          (X returns at most the ~3,200 most recent posts)
 *   GET /2/tweets/:id
 * Plus the public oEmbed endpoint as a no-credentials fallback for single public posts.
 * Nothing here scrapes, bypasses protection, or reads protected accounts.
 */

const API = "https://api.x.com/2";
const POST_FIELDS = "tweet.fields=created_at,attachments,note_tweet,referenced_tweets,author_id&expansions=attachments.media_keys,author_id&media.fields=type,url,preview_image_url,width,height,alt_text,variants&user.fields=username,name";

export type XMedia = { type: "photo" | "video" | "animated_gif"; url: string | null; previewUrl: string | null; width?: number; height?: number; alt?: string; videoUrl?: string | null };
export type XPost = { id: string; text: string; createdAt: string | null; authorHandle: string; url: string; media: XMedia[] };

export type XErrorKind = "not_configured" | "not_found" | "protected" | "unauthorized" | "forbidden" | "rate_limited" | "network" | "unknown";

export class XError extends Error {
  constructor(
    public kind: XErrorKind,
    message: string,
    public resetAt?: Date,
  ) {
    super(message);
  }
}

type ApiMedia = { media_key: string; type: XMedia["type"]; url?: string; preview_image_url?: string; width?: number; height?: number; alt_text?: string; variants?: { content_type: string; url: string; bit_rate?: number }[] };
type ApiTweet = { id: string; text: string; created_at?: string; author_id?: string; note_tweet?: { text: string }; attachments?: { media_keys?: string[] } };
type ApiResponse<T> = {
  data?: T;
  includes?: { media?: ApiMedia[]; users?: { id: string; username: string }[] };
  meta?: { next_token?: string; result_count?: number };
  errors?: { title?: string; detail?: string; type?: string }[];
};

/** The token saved (encrypted) from the admin panel wins; X_BEARER_TOKEN on the server is the fallback. */
export async function xToken(): Promise<string | null> {
  return (await getSecret("x_bearer_token")) || process.env.X_BEARER_TOKEN || null;
}

async function token(): Promise<string> {
  const t = await xToken();
  if (!t) throw new XError("not_configured", "The X API is not connected yet. Add the X bearer token on the Import from X page.");
  return t;
}

/** Checks a token with one lightweight lookup before it is saved. */
export async function verifyToken(candidate: string, handle = "X"): Promise<{ ok: true } | { ok: false; kind: XErrorKind; error: string }> {
  try {
    const res = await fetch(`${API}/users/by/username/${encodeURIComponent(handle)}`, { headers: { authorization: `Bearer ${candidate}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => ({}))) as { title?: string; detail?: string; reason?: string };
    const why = [body.title, body.detail].filter(Boolean).join(": ");
    if (res.status === 401)
      return {
        ok: false,
        kind: "unauthorized",
        error: `X rejected this token${why ? ` (${why})` : ""}. Make sure you copied the Bearer Token (not the API Key, API Secret or Access Token), the whole value including any %2B / %3D characters. If you regenerated it, use the newest one.`,
      };
    if (res.status === 402) return { ok: false, kind: "forbidden", error: "The token is valid, but the X developer account has no credits yet. Add credits under Billing at console.x.com." };
    if (res.status === 429) return { ok: false, kind: "rate_limited", error: "X's rate limit was reached while checking the token." };
    if (res.status === 403) return { ok: false, kind: "forbidden", error: `The token is valid, but X does not allow this request yet${why ? ` (${why})` : ""}. Check that the app is inside a project and the account has credits.` };
    return { ok: false, kind: "unknown", error: `X could not check the token (${res.status}${why ? `: ${why}` : ""}).` };
  } catch {
    return { ok: false, kind: "network", error: "Could not reach X to check the token." };
  }
}

async function call<T>(path: string): Promise<ApiResponse<T>> {
  // Read the key before the request, so "not configured" is reported as such (and lets callers fall back
  // to the public embed) instead of being swallowed as a network error.
  const bearer = await token();
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, { headers: { authorization: `Bearer ${bearer}` }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new XError("network", "Could not reach X. Check the connection and try again.");
  }
  if (res.status === 429) {
    const reset = Number(res.headers.get("x-rate-limit-reset"));
    const resetAt = reset ? new Date(reset * 1000) : undefined;
    throw new XError("rate_limited", `X's rate limit was reached${resetAt ? `. You can resume after ${resetAt.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })} IST` : ""}.`, resetAt);
  }
  if (res.status === 401) throw new XError("unauthorized", "X rejected the saved token. Replace it on the Post from X page.");
  if (res.status === 402) throw new XError("forbidden", "The X developer account has no credits left. Add credits under Billing at console.x.com.");
  if (res.status === 403) throw new XError("forbidden", "Your X API plan does not allow this request (or the account is protected).");
  const body = (await res.json().catch(() => ({}))) as ApiResponse<T>;
  if (!res.ok) throw new XError("unknown", body.errors?.[0]?.detail ?? `X API error (${res.status}).`);
  return body;
}

/** Highest-quality MP4 of a video or GIF (X also lists an HLS playlist, which we skip). */
function bestMp4(variants: ApiMedia["variants"]): string | null {
  const mp4 = (variants ?? []).filter((v) => v.content_type === "video/mp4").sort((a, b) => (b.bit_rate ?? 0) - (a.bit_rate ?? 0));
  return mp4[0]?.url ?? null;
}

function normalize(t: ApiTweet, includes: ApiResponse<unknown>["includes"], handle?: string): XPost {
  const media = (t.attachments?.media_keys ?? [])
    .map((k) => includes?.media?.find((m) => m.media_key === k))
    .filter((m): m is ApiMedia => Boolean(m))
    .map((m) => ({ type: m.type, url: m.url ?? null, previewUrl: m.preview_image_url ?? null, width: m.width, height: m.height, alt: m.alt_text, videoUrl: bestMp4(m.variants) }));
  const author = handle ?? includes?.users?.find((u) => u.id === t.author_id)?.username ?? "i";
  return { id: t.id, text: t.note_tweet?.text ?? t.text, createdAt: t.created_at ?? null, authorHandle: author, url: `https://x.com/${author}/status/${t.id}`, media };
}

export async function getUser(username: string): Promise<{ id: string; username: string; name: string }> {
  const r = await call<{ id: string; username: string; name: string; protected?: boolean }>(`/users/by/username/${encodeURIComponent(username)}?user.fields=protected`);
  if (!r.data) throw new XError("not_found", `No X account named @${username} was found.`);
  if (r.data.protected) throw new XError("protected", `@${username} is a protected account, so its posts cannot be imported.`);
  return r.data;
}

/** One page (up to 100) of an account's own posts, newest first; retweets and replies excluded. */
export async function getUserPosts(userId: string, handle: string, nextToken?: string | null, sinceId?: string | null) {
  // since_id: only posts newer than the newest one we already have (X bills per post returned).
  const qs = `max_results=100&exclude=retweets,replies&${POST_FIELDS}${nextToken ? `&pagination_token=${encodeURIComponent(nextToken)}` : ""}${sinceId ? `&since_id=${sinceId}` : ""}`;
  const r = await call<ApiTweet[]>(`/users/${userId}/tweets?${qs}`);
  return { posts: (r.data ?? []).map((t) => normalize(t, r.includes, handle)), nextToken: r.meta?.next_token ?? null };
}

export async function getPost(id: string): Promise<XPost> {
  const r = await call<ApiTweet>(`/tweets/${id}?${POST_FIELDS}`);
  if (!r.data) {
    const e = r.errors?.[0];
    if (e?.type?.includes("not-authorized")) throw new XError("protected", "This post is from a protected account.");
    throw new XError("not_found", "This post was not found. It may have been deleted.");
  }
  return normalize(r.data, r.includes);
}

type SyndicationMedia = {
  type: "photo" | "video" | "animated_gif";
  media_url_https: string;
  original_info?: { width: number; height: number };
  ext_alt_text?: string;
  video_info?: { variants: { content_type: string; url: string; bitrate?: number }[] };
};

/**
 * X's public embed data (the source the official embed widget renders from). Public posts only, no key needed;
 * gives the exact time plus photos, video thumbnails and video files.
 */
export async function getPostViaSyndication(url: string): Promise<XPost> {
  const parsed = parsePostUrl(url);
  if (!parsed) throw new XError("not_found", "That is not a valid X post link.");
  const embedToken = ((Number(parsed.id) / 1e15) * Math.PI).toString(36).replace(/(0+|\.)/g, "");
  let res: Response;
  try {
    res = await fetch(`https://cdn.syndication.twimg.com/tweet-result?id=${parsed.id}&lang=en&token=${embedToken}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new XError("network", "Could not reach X.");
  }
  if (res.status === 404) throw new XError("not_found", "This post was not found. It may be deleted or from a protected account.");
  if (!res.ok) throw new XError("unknown", `X could not provide this post (${res.status}).`);
  const body = (await res.json().catch(() => null)) as {
    id_str?: string; text?: string; created_at?: string; user?: { screen_name?: string }; mediaDetails?: SyndicationMedia[];
    entities?: { media?: { url: string }[]; urls?: { url: string; expanded_url: string }[] };
  } | null;
  if (!body?.id_str) throw new XError("not_found", "This post is not available. It may be deleted, age-restricted or from a protected account.");
  let text = body.text ?? "";
  for (const m of body.entities?.media ?? []) text = text.replace(m.url, "");
  for (const u of body.entities?.urls ?? []) text = text.replace(u.url, u.expanded_url);
  const handle = body.user?.screen_name ?? parsed.handle;
  const media: XMedia[] = (body.mediaDetails ?? []).map((m) => ({
    type: m.type,
    url: m.type === "photo" ? m.media_url_https : null,
    previewUrl: m.type === "photo" ? null : m.media_url_https,
    width: m.original_info?.width,
    height: m.original_info?.height,
    alt: m.ext_alt_text,
    videoUrl: m.video_info ? bestMp4(m.video_info.variants.map((v) => ({ content_type: v.content_type, url: v.url, bit_rate: v.bitrate }))) : null,
  }));
  return { id: parsed.id, text: text.trim(), createdAt: body.created_at ?? null, authorHandle: handle, url: `https://x.com/${handle}/status/${parsed.id}`, media };
}

/** Public oEmbed: works without API credentials for public posts. Text only, no media files. */
export async function getPostViaOEmbed(url: string): Promise<XPost> {
  const parsed = parsePostUrl(url);
  if (!parsed) throw new XError("not_found", "That is not a valid X post link.");
  let res: Response;
  try {
    // publish.twitter.com now redirects here.
    res = await fetch(`https://publish.x.com/oembed?omit_script=1&dnt=true&url=${encodeURIComponent(`https://x.com/${parsed.handle}/status/${parsed.id}`)}`, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  } catch {
    throw new XError("network", "Could not reach X.");
  }
  if (res.status === 404) throw new XError("not_found", "This post was not found. It may be deleted or from a protected account.");
  if (!res.ok) throw new XError("unknown", `X could not provide this post (${res.status}).`);
  const body = (await res.json()) as { html: string; author_url?: string };
  const p = body.html.match(/<p[^>]*>([\s\S]*?)<\/p>/)?.[1] ?? "";
  const text = p
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<a[^>]*>(pic\.twitter\.com\/\S+)<\/a>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .trim();
  const date = body.html.match(/>([A-Z][a-z]+ \d{1,2}, \d{4})<\/a><\/blockquote>/)?.[1];
  const handle = body.author_url?.split("/").pop() ?? parsed.handle;
  return { id: parsed.id, text, createdAt: date ? new Date(`${date} 00:00 UTC`).toISOString() : null, authorHandle: handle, url: `https://x.com/${handle}/status/${parsed.id}`, media: [] };
}

export function parseAccountUrl(input: string): string | null {
  const v = input.trim().replace(/^@/, "");
  if (/^[A-Za-z0-9_]{1,15}$/.test(v)) return v;
  const m = v.match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/?(?:\?.*)?$/);
  return m && !["home", "explore", "i", "search", "settings"].includes(m[1].toLowerCase()) ? m[1] : null;
}

export function parsePostUrl(input: string): { handle: string; id: string } | null {
  const m = input.trim().match(/^https?:\/\/(?:www\.|mobile\.)?(?:x|twitter)\.com\/([A-Za-z0-9_]{1,15})\/status(?:es)?\/(\d{5,25})/);
  return m ? { handle: m[1], id: m[2] } : null;
}

/** Best media URL to import as the hero image (photo, or a video's preview frame). */
export function heroCandidate(media: XMedia[]): string | null {
  for (const m of media) {
    if (m.type === "photo" && m.url) return `${m.url}?name=large`;
    if (m.previewUrl) return m.previewUrl;
  }
  return null;
}

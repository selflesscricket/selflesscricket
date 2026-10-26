import "server-only";
import { cachedBy, commentsTag } from "@/lib/cache";
import { db } from "@/lib/supabase/server";

/** Public view of a comment: never includes email or visitor hash. */
export type PublicComment = { id: string; display_name: string; body: string; created_at: string };

async function approvedCommentsUncached(articleId: string): Promise<PublicComment[]> {
  const { data } = await db()
    .from("comments")
    .select("id, display_name, body, created_at")
    .eq("article_id", articleId)
    .eq("status", "approved")
    .order("created_at", { ascending: true })
    .limit(200);
  return (data ?? []) as PublicComment[];
}

/** Uncached, for the live comment list the story page loads in the browser (pages themselves are CDN-cached). */
export const liveComments = approvedCommentsUncached;

export const approvedComments = cachedBy(approvedCommentsUncached, "comments:approvedComments", (articleId) => [commentsTag(articleId)]);

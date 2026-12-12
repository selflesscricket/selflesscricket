import { z } from "zod";
import { liveComments } from "@/features/comments/queries";
import { assertLiveArticle, jsonPost } from "@/lib/api";
import { hmac, rateLimit, ensureVisitor } from "@/lib/security";
import { db } from "@/lib/supabase/server";

/** Repeat opens by the same visitor within this window count once (stops refresh-spamming). */
const WINDOW_MS = 30 * 60_000;

/**
 * Everything a story page shows live, in one request (one function run instead of three): records the view, then
 * returns the view count, this reader's like state, the like and comment counts, and the approved comments.
 *
 * A view counts each time someone opens the story, except repeat opens by the same visitor within 30 minutes. Each
 * window gets its own row key, so the table's (article, visitor, day) primary key dedupes per window.
 * `count: false` (admin previews) only reads.
 */
export const POST = jsonPost(z.object({ articleId: z.string().uuid(), count: z.boolean().default(true) }), async ({ articleId, count }) => {
  const visitor = await ensureVisitor();

  if (count) {
    // Independent checks run together: each is a database round trip.
    const [allowed, live] = await Promise.all([rateLimit(`view:${visitor}`, 300, 3600), assertLiveArticle(articleId).then(() => true).catch(() => false)]);
    if (allowed && live) {
      const windowKey = hmac(`${visitor}:${Math.floor(Date.now() / WINDOW_MS)}`, "view-window");
      await db()
        .from("article_views")
        .upsert({ article_id: articleId, visitor_hash: windowKey }, { onConflict: "article_id,visitor_hash,view_date", ignoreDuplicates: true });
    }
  }

  const [{ data: article }, mine, list] = await Promise.all([
    db().from("articles").select("total_views, like_count, comment_count").eq("id", articleId).maybeSingle(),
    db().from("article_likes").select("article_id").eq("article_id", articleId).eq("visitor_hash", visitor).maybeSingle(),
    liveComments(articleId),
  ]);
  return {
    views: (article?.total_views as number | undefined) ?? null,
    liked: Boolean(mine.data),
    likes: (article?.like_count as number | undefined) ?? 0,
    comments: (article?.comment_count as number | undefined) ?? 0,
    list,
  };
});

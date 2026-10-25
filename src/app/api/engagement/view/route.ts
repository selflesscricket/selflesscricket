import { z } from "zod";
import { assertLiveArticle, jsonPost } from "@/lib/api";
import { hmac, rateLimit, visitorHash, ensureVisitor } from "@/lib/security";
import { db } from "@/lib/supabase/server";

async function currentViews(articleId: string): Promise<number | null> {
  const { data } = await db().from("articles").select("total_views").eq("id", articleId).maybeSingle();
  return (data?.total_views as number | undefined) ?? null;
}

/** Repeat opens by the same visitor within this window count once (stops refresh-spamming). */
const WINDOW_MS = 30 * 60_000;

/**
 * Counts a view each time someone opens the story, except repeat opens by the same visitor within 30 minutes.
 * Each window gets its own row key, so the table's (article, visitor, day) primary key dedupes per window.
 * Returns the live total so the page can show an up-to-date count (the page itself is cached).
 */
export const POST = jsonPost(z.object({ articleId: z.string().uuid() }), async ({ articleId }) => {
  const visitor = await ensureVisitor();
  if (!(await rateLimit(`view:${visitor}`, 300, 3600))) return { counted: false, views: await currentViews(articleId) };
  await assertLiveArticle(articleId);
  const windowKey = hmac(`${visitor}:${Math.floor(Date.now() / WINDOW_MS)}`, "view-window");
  const { error } = await db()
    .from("article_views")
    .upsert({ article_id: articleId, visitor_hash: windowKey }, { onConflict: "article_id,visitor_hash,view_date", ignoreDuplicates: true });
  return { counted: !error, views: await currentViews(articleId) };
});

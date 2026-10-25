import { NextResponse } from "next/server";
import { z } from "zod";
import { assertLiveArticle, errorResponse, jsonPost } from "@/lib/api";
import { HttpError, rateLimit, visitorHash } from "@/lib/security";
import { db } from "@/lib/supabase/server";

async function state(articleId: string, visitor: string | null) {
  const [{ data: article }, mine] = await Promise.all([
    db().from("articles").select("like_count").eq("id", articleId).maybeSingle(),
    visitor
      ? db().from("article_likes").select("article_id").eq("article_id", articleId).eq("visitor_hash", visitor).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return { liked: Boolean(mine.data), count: article?.like_count ?? 0 };
}

export async function GET(req: Request) {
  try {
    const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get("articleId"));
    if (!id.success) throw new HttpError(400, "Invalid story.");
    return NextResponse.json(await state(id.data, await visitorHash()), { headers: { "cache-control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * Guest like/unlike. Keyed on an anonymous browser id, so one browser counts once.
 * This deters casual repeat-liking; it cannot stop someone clearing cookies or using many browsers.
 */
export const POST = jsonPost(z.object({ articleId: z.string().uuid(), like: z.boolean() }), async ({ articleId, like }) => {
  const visitor = await visitorHash();
  if (!visitor) throw new HttpError(400, "Please enable cookies to like stories.");
  if (!(await rateLimit(`like:${visitor}`, 30, 600))) throw new HttpError(429, "Too many likes. Slow down a little.");
  await assertLiveArticle(articleId);
  if (like) {
    await db().from("article_likes").upsert({ article_id: articleId, visitor_hash: visitor }, { onConflict: "article_id,visitor_hash", ignoreDuplicates: true });
  } else {
    await db().from("article_likes").delete().eq("article_id", articleId).eq("visitor_hash", visitor);
  }
  return state(articleId, visitor);
});

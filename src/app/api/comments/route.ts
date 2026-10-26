import { NextResponse } from "next/server";
import { z } from "zod";
import { liveComments } from "@/features/comments/queries";
import { commentSchema, looksAutomated } from "@/features/comments/schema";
import { getSettings } from "@/features/settings/queries";
import { assertLiveArticle, errorResponse, jsonPost } from "@/lib/api";
import { refreshComments } from "@/lib/cache";
import { HttpError, ipHash, rateLimit, visitorHash, ensureVisitor } from "@/lib/security";
import { db } from "@/lib/supabase/server";

/**
 * Guest comment. Stored as "pending" unless Admin → Settings → Comments allows publishing without review.
 * Returns the saved comment so the page can show it to the writer immediately.
 */
export const POST = jsonPost(commentSchema, async (input) => {
  const [visitor, ip] = await Promise.all([ensureVisitor(), ipHash()]);

  // Independent checks run together: each is a database round trip.
  const [perVisitor, perIp, article, settings] = await Promise.all([
    rateLimit(`comment:${visitor}`, 3, 600),
    rateLimit(`comment-ip:${ip}`, 10, 3600),
    assertLiveArticle(input.articleId),
    getSettings(),
  ]);
  if (!perVisitor || !perIp) throw new HttpError(429, "You are commenting too quickly. Try again in a few minutes.");
  if (!article.comments_enabled) throw new HttpError(403, "Comments are closed for this story.");

  const status = settings.comments.autoApprove ? "approved" : "pending";
  const fake = { ok: true, comment: { id: crypto.randomUUID(), display_name: input.name, body: input.body, created_at: new Date().toISOString(), status } };
  // Bot-like submissions get a normal-looking success so bots learn nothing; nothing is stored.
  if (input.website || looksAutomated(input.renderedAt)) return fake;

  const { data, error } = await db()
    .from("comments")
    .insert({ article_id: article.id, display_name: input.name, email: input.email ?? null, body: input.body, visitor_hash: visitor, status })
    .select("id, display_name, body, created_at, status")
    .single();
  if (error) throw new Error(`comment insert: ${error.message}`);
  if (status === "approved") refreshComments(article.id, article.slug);
  return { ok: true, comment: data };
});

/** The story's approved comments, always fresh: cached story pages can't lag behind new comments. */
export async function GET(req: Request) {
  try {
    const id = z.string().uuid().safeParse(new URL(req.url).searchParams.get("articleId"));
    if (!id.success) throw new HttpError(400, "Invalid story.");
    return NextResponse.json({ comments: await liveComments(id.data) }, { headers: { "cache-control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

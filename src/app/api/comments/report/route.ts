import { jsonPost } from "@/lib/api";
import { reportSchema } from "@/features/comments/schema";
import { HttpError, rateLimit, visitorHash } from "@/lib/security";
import { db } from "@/lib/supabase/server";

export const POST = jsonPost(reportSchema, async ({ commentId, reason }) => {
  const visitor = await visitorHash();
  if (!visitor) throw new HttpError(400, "Please enable cookies to report comments.");
  if (!(await rateLimit(`report:${visitor}`, 10, 3600))) throw new HttpError(429, "Too many reports. Try again later.");
  const { data: comment } = await db().from("comments").select("id").eq("id", commentId).eq("status", "approved").maybeSingle();
  if (!comment) throw new HttpError(404, "Comment not found.");
  await db()
    .from("comment_reports")
    .upsert({ comment_id: commentId, visitor_hash: visitor, reason: reason ?? null }, { onConflict: "comment_id,visitor_hash", ignoreDuplicates: true });
  return { ok: true };
});

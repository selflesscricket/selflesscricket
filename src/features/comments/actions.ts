"use server";

import { refreshComments } from "@/lib/cache";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";

const schema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(100),
  action: z.enum(["approve", "reject", "hide", "delete", "dismiss_reports"]),
});

export async function moderateCommentsAction(input: z.input<typeof schema>): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: "Select at least one comment." };
  const { ids, action } = p.data;
  // Looked up first (deleted comments are gone afterwards): only these stories' pages are refreshed.
  const { data: rows } = await db().from("comments").select("article:articles(id, slug)").in("id", ids);
  const affected = [...new Map(((rows ?? []) as unknown as { article: { id: string; slug: string } | null }[]).flatMap((r) => (r.article ? [[r.article.id, r.article] as const] : []))).values()];

  if (action === "delete") {
    await db().from("comments").delete().in("id", ids);
  } else if (action === "dismiss_reports") {
    await db().from("comment_reports").update({ resolved_at: new Date().toISOString() }).in("comment_id", ids).is("resolved_at", null);
  } else {
    const status = { approve: "approved", reject: "rejected", hide: "hidden" }[action];
    await db().from("comments").update({ status, moderated_at: new Date().toISOString(), moderated_by: admin.id }).in("id", ids);
    // Acting on a reported comment resolves its reports.
    await db().from("comment_reports").update({ resolved_at: new Date().toISOString() }).in("comment_id", ids).is("resolved_at", null);
  }
  await audit(admin.id, `comment.${action}`, "comment", ids.join(","));
  for (const a of affected) refreshComments(a.id, a.slug);
  return { ok: true };
}

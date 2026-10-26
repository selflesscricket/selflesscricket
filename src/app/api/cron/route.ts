import { refreshArticles, refreshEverything } from "@/lib/cache";
import { NextResponse } from "next/server";
import { purgePagesNow } from "@/lib/cdn";
import { safeEqualText } from "@/lib/security";
import { db } from "@/lib/supabase/server";

/**
 * Periodic job (Vercel Cron in vercel.json, or the Netlify scheduled function in netlify/functions/cron.mts): recomputes Trending Now, flips scheduled articles whose
 * time has come to "published", purges expired auth rows and refreshes cached pages.
 * Protected by CRON_SECRET, sent as a Bearer token.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !safeEqualText(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  // Maintenance: ?purge=1 only clears the edge page cache (used to check purging works on the live site).
  if (new URL(req.url).searchParams.get("purge") === "1") {
    return NextResponse.json(await purgePagesNow(), { headers: { "cache-control": "no-store" } });
  }
  const now = new Date().toISOString();
  const { data: due } = await db()
    .from("articles")
    .update({ status: "published" })
    .eq("status", "scheduled")
    .lte("published_at", now)
    .select("id, slug");
  await db().rpc("refresh_trending");
  const dayAgo = new Date(Date.now() - 86_400_000).toISOString();
  await Promise.all([
    db().from("admin_otps").delete().lt("created_at", dayAgo),
    db().from("admin_sessions").delete().lt("expires_at", now),
    db().from("rate_limits").delete().lt("window_start", dayAgo),
  ]);
  // Only clear caches when a scheduled story actually went live (this job runs every 15 minutes).
  // ?refresh=1 forces a full refresh, e.g. after editing data directly in the database.
  if (new URL(req.url).searchParams.get("refresh") === "1") refreshEverything();
  else if (due?.length) refreshArticles(...(due as { slug: string }[]).map((d) => d.slug));
  return NextResponse.json({ ok: true, published: due?.length ?? 0 });
}

import { NextResponse } from "next/server";
import { CARD_SELECT } from "@/features/articles/queries";
import { db } from "@/lib/supabase/server";

export const revalidate = 600;

/**
 * Legacy endpoint kept for compatibility with the old site's search index
 * (same compact keys: t=title, s=slug, d=date, c=category, x=excerpt, i=image).
 */
export async function GET() {
  const { data } = await db()
    .from("articles")
    .select(CARD_SELECT)
    .in("status", ["published", "scheduled"])
    .lte("published_at", new Date().toISOString())
    .order("published_at", { ascending: false })
    .limit(1000);
  type Row = { title: string; slug: string; published_at: string; summary: string | null; category: { name: string } | null; hero: { url: string } | null };
  const rows = (data ?? []) as unknown as Row[];
  return NextResponse.json(
    rows.map((r) => ({ t: r.title, s: r.slug, d: r.published_at, c: r.category?.name ?? "", x: r.summary ?? "", i: r.hero?.url ?? "" })),
  );
}

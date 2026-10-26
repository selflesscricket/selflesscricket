import "server-only";
import { db } from "@/lib/supabase/server";

/** How many stories link to each player/team/tournament/tag (read in pages of 1,000, the database's row limit). */
export async function linkCounts(table: "article_players" | "article_teams" | "article_tournaments" | "article_tags", column: string): Promise<Record<string, number>> {
  const counts: Record<string, number> = {};
  for (let from = 0; from < 100_000; from += 1000) {
    const { data } = await db().from(table).select(column).range(from, from + 999);
    const rows = (data ?? []) as unknown as Record<string, string>[];
    for (const r of rows) counts[r[column]] = (counts[r[column]] ?? 0) + 1;
    if (rows.length < 1000) break;
  }
  return counts;
}

"use server";

import { randomUUID } from "node:crypto";
import { refreshSite } from "@/lib/cache";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";

const section = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["featured", "trending", "most_read", "latest", "category", "best_stories", "editor_picks", "topics", "about", "collaborators", "on_this_day", "ad"]),
  title: z.string().trim().min(1, "Every section needs a title.").max(80),
  category_id: z.string().uuid().nullable().optional(),
  item_limit: z.number().int().min(1).max(24),
  visible: z.boolean(),
  picks: z.array(z.string().uuid()).max(24).default([]),
});

/**
 * Saves the whole homepage layout in one go: order, visibility, settings and hand-picked stories.
 * Batched into a handful of database calls (not a few per section), so saving is quick.
 * Returns the section ids in order, so new sections get their id without reloading the page.
 */
export async function saveHomepageAction(input: unknown): Promise<{ ok: true; ids: string[] } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const parsed = z.array(section).max(40).safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid layout." };
  const sections = parsed.data;
  if (sections.some((s) => s.kind === "category" && !s.category_id)) return { ok: false, error: "Choose a category for each category section." };

  const rows = sections.map((s, i) => ({
    id: s.id ?? randomUUID(),
    kind: s.kind,
    title: s.title,
    category_id: s.kind === "category" ? s.category_id : null,
    item_limit: s.item_limit,
    visible: s.visible,
    sort_order: (i + 1) * 10,
  }));
  const ids = rows.map((r) => r.id);

  const [{ data: existing }, up] = await Promise.all([
    db().from("homepage_sections").select("id"),
    db().from("homepage_sections").upsert(rows, { onConflict: "id" }),
  ]);
  if (up.error) return { ok: false, error: up.error.message };
  const removed = (existing ?? []).map((e: { id: string }) => e.id).filter((id) => !ids.includes(id));

  const picks = sections.flatMap((s, i) =>
    s.kind === "featured" || s.kind === "editor_picks" ? s.picks.map((article_id, j) => ({ section_id: ids[i], article_id, sort_order: j })) : [],
  );
  const [delPicks] = await Promise.all([
    db().from("homepage_picks").delete().in("section_id", ids),
    removed.length ? db().from("homepage_sections").delete().in("id", removed) : Promise.resolve({ error: null }),
  ]);
  if (delPicks.error) return { ok: false, error: delPicks.error.message };
  const [ins] = await Promise.all([
    picks.length ? db().from("homepage_picks").insert(picks) : Promise.resolve({ error: null }),
    audit(admin.id, "homepage.save", "homepage_sections"),
  ]);
  if (ins.error) return { ok: false, error: ins.error.message };
  refreshSite();
  return { ok: true, ids };
}

export async function searchArticlesAction(q: string): Promise<{ id: string; title: string; published_at: string | null }[]> {
  await requireAdmin();
  let query = db().from("articles").select("id, title, published_at").in("status", ["published", "scheduled"]).order("published_at", { ascending: false }).limit(10);
  if (q.trim()) query = query.ilike("title", `%${q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data } = await query;
  return (data ?? []) as { id: string; title: string; published_at: string | null }[];
}

"use server";

import { refreshEverything } from "@/lib/cache";
import { z } from "zod";
import { ARTICLE_TYPES } from "@/lib/article-types";
import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const uuidOrNull = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .pipe(z.string().uuid().nullable());
const base = { id: z.string().uuid().optional(), name: z.string().trim().min(1, "Enter a name.").max(80), slug: z.string().trim().max(80).optional().default("") };

const SCHEMAS = {
  categories: z.object({ ...base, article_type: z.enum(ARTICLE_TYPES).default("cricket"), description: text(400), seo_title: text(70), seo_description: text(170), sort_order: z.number().int().min(0).max(9999).optional(), active: z.boolean().default(true) }),
  // Politicians, parties and regions are tags in a group (Browse menu); "" means a plain tag.
  tags: z.object({ ...base, tag_group: z.enum(["politician", "party", "region"]).nullable().optional().or(z.literal("").transform(() => null)) }),
  players: z.object({ ...base, role: text(60), batting_style: text(60), bowling_style: text(60), bio: text(2000), photo_id: uuidOrNull, team_id: uuidOrNull }),
  teams: z.object({ ...base, short_name: text(10), kind: z.enum(["international", "franchise", "domestic"]), description: text(2000), logo_id: uuidOrNull }),
  tournaments: z.object({ ...base, description: text(2000), cricket_format: z.enum(["test", "odi", "t20"]).optional().nullable().or(z.literal("").transform(() => null)), logo_id: uuidOrNull, team_ids: z.array(z.string().uuid()).max(40).default([]) }),
} as const;

export type EntityKind = keyof typeof SCHEMAS;
const PUBLIC_PATH: Record<EntityKind, string> = { categories: "/category/", tags: "/tag/", players: "/player/", teams: "/team/", tournaments: "/tournament/" };

export async function saveEntityAction(kind: EntityKind, input: Record<string, unknown>): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const schema = SCHEMAS[kind];
  if (!schema) return { ok: false, error: "Unknown type." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const { id, team_ids, ...row } = parsed.data as Record<string, unknown> & { id?: string; team_ids?: string[] };
  row.slug = slugify(String(row.slug || row.name));
  if (!row.slug) return { ok: false, error: "The name needs at least one letter or number." };

  const { data: old } = id ? await db().from(kind).select(kind === "categories" ? "slug, article_type" : "slug").eq("id", id).maybeSingle() : { data: null };
  // A category with articles can't switch between Cricket and Politics: its stories would end up in the wrong section.
  const oldType = (old as { article_type?: string } | null)?.article_type;
  if (kind === "categories" && id && oldType && oldType !== row.article_type) {
    const { count } = await db().from("article_categories").select("article_id", { count: "exact", head: true }).eq("category_id", id);
    if (count) return { ok: false, error: `${count} article${count === 1 ? " is" : "s are"} in this category, so its type can't change. Move them to another category first.` };
  }
  const result = id ? await db().from(kind).update(row).eq("id", id).select("id").single() : await db().from(kind).insert(row).select("id").single();
  if (result.error) {
    return { ok: false, error: result.error.code === "23505" ? "Another entry already uses this name or URL." : result.error.message };
  }
  const savedId = result.data.id as string;

  if (kind === "tournaments" && team_ids) {
    await db().from("tournament_teams").delete().eq("tournament_id", savedId);
    if (team_ids.length) await db().from("tournament_teams").insert(team_ids.map((t) => ({ tournament_id: savedId, team_id: t })));
  }
  // Renamed URLs keep working.
  const oldSlug = (old as { slug?: string } | null)?.slug;
  if (oldSlug && oldSlug !== row.slug) {
    await db().from("redirects").upsert({ from_path: `${PUBLIC_PATH[kind]}${oldSlug}`, to_path: `${PUBLIC_PATH[kind]}${row.slug}`, status_code: 301 }, { onConflict: "from_path" });
  }
  await audit(admin.id, `${kind}.save`, kind, savedId, { name: row.name });
  refreshEverything();
  return { ok: true, id: savedId };
}

export async function deleteEntityAction(kind: EntityKind, id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  if (!SCHEMAS[kind]) return { ok: false, error: "Unknown type." };
  const eid = z.string().uuid().parse(id);
  if (kind === "categories") {
    const { count } = await db().from("article_categories").select("article_id", { count: "exact", head: true }).eq("category_id", eid);
    if (count) return { ok: false, error: `${count} article${count === 1 ? " is" : "s are"} in this category. Move them first, or hide the category instead.` };
  }
  const { error } = await db().from(kind).delete().eq("id", eid);
  if (error) return { ok: false, error: error.message };
  await audit(admin.id, `${kind}.delete`, kind, eid);
  refreshEverything();
  return { ok: true };
}

export async function reorderCategoriesAction(ids: string[]): Promise<{ ok: boolean }> {
  await requireAdmin();
  const list = z.array(z.string().uuid()).max(200).parse(ids);
  await Promise.all(list.map((id, i) => db().from("categories").update({ sort_order: (i + 1) * 10 }).eq("id", id)));
  refreshEverything();
  return { ok: true };
}

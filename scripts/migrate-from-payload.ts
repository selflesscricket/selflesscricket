/**
 * Migrates content from the old Payload CMS (public REST API) into Supabase.
 *
 *   npm run migrate              # full run
 *   npm run migrate -- --dry-run # fetch and report only, write nothing
 *
 * Safe to re-run: every row is keyed by its old Payload id (legacy_id), so a second run updates
 * rather than duplicates. Slugs, dates, view counts and X post ids are preserved exactly, so every
 * existing /posts/{slug} URL keeps working without redirects.
 */
import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import { config } from "dotenv";
import { lexicalToHtml } from "../src/lib/sanitize";
import { countWords, htmlToText, readingMinutes } from "../src/lib/utils";

config({ path: ".env.local" });
config();

const SOURCE = process.env.LEGACY_CMS_URL ?? "https://selflesscricket-cms-api.tsblack.in";
const X_HANDLE = "SelflessCricket"; // the old site links "Originally posted on X" to this account
const DRY = process.argv.includes("--dry-run");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local");
const db = createClient(url, key, { auth: { persistSession: false } });

const useCloudinary = Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);
if (useCloudinary) {
  cloudinary.config({ cloud_name: process.env.CLOUDINARY_CLOUD_NAME, api_key: process.env.CLOUDINARY_API_KEY, api_secret: process.env.CLOUDINARY_API_SECRET, secure: true });
}

// The old CMS labels every team "international". These are franchise sides (factual correction from the audit).
const FRANCHISES = new Set([
  "chennai-super-kings", "mumbai-indians", "royal-challengers-bengaluru", "royal-challengers-bangalore", "kolkata-knight-riders",
  "delhi-capitals", "punjab-kings", "rajasthan-royals", "sunrisers-hyderabad", "gujarat-titans", "lucknow-super-giants",
]);
// Only formats that are definitional for the competition; mixed-format or non-international events stay unset.
const TOURNAMENT_FORMAT: Record<string, "test" | "odi" | "t20"> = {
  "odi-world-cup": "odi", "t20-world-cup": "t20", ipl: "t20", "women-s-premier-league": "t20", "icc-champions-trophy": "odi",
};

type Doc = Record<string, unknown> & { id: number };

async function fetchAll(collection: string, depth = 0): Promise<Doc[]> {
  const out: Doc[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`${SOURCE}/api/${collection}?limit=100&page=${page}&depth=${depth}`);
    if (!res.ok) throw new Error(`${collection} page ${page}: HTTP ${res.status}`);
    const body = (await res.json()) as { docs: Doc[]; hasNextPage: boolean; totalDocs: number };
    out.push(...body.docs);
    if (!body.hasNextPage) {
      if (out.length !== body.totalDocs) throw new Error(`${collection}: expected ${body.totalDocs}, got ${out.length}`);
      return out;
    }
  }
}

async function upsert(table: string, rows: Record<string, unknown>[], conflict = "legacy_id") {
  if (DRY || !rows.length) return new Map<number, string>();
  const map = new Map<number, string>();
  for (let i = 0; i < rows.length; i += 200) {
    const { data, error } = await db.from(table).upsert(rows.slice(i, i + 200), { onConflict: conflict }).select("id, legacy_id");
    if (error) throw new Error(`${table}: ${error.message}`);
    for (const r of data as { id: string; legacy_id: number }[]) map.set(r.legacy_id, r.id);
  }
  return map;
}

type LegacyMedia = { id: number; url: string; filename: string; alt?: string; width?: number; height?: number; mimeType?: string; filesize?: number };

async function migrateMedia(m: LegacyMedia, title: string): Promise<Record<string, unknown>> {
  const sourceUrl = m.url.startsWith("http") ? m.url : `${SOURCE}${m.url}`;
  // Old alt text is often the raw tweet or a filename; fall back to the headline when it looks like that.
  const alt = !m.alt || m.alt.length > 160 || /\.(webp|jpe?g|png)$/i.test(m.alt) ? title : m.alt;
  const base = { legacy_id: m.id, alt, width: m.width ?? null, height: m.height ?? null, bytes: m.filesize ?? null, format: m.mimeType?.split("/")[1] ?? null };
  if (useCloudinary && !DRY) {
    const publicId = `selflesscricket/legacy/${m.filename.replace(/\.[^.]+$/, "")}`;
    try {
      const up = await cloudinary.uploader.upload(sourceUrl, { public_id: publicId, overwrite: false, resource_type: "image" });
      return { ...base, provider: "cloudinary", public_id: up.public_id, url: up.secure_url, width: up.width, height: up.height, bytes: up.bytes, format: up.format };
    } catch (err) {
      console.warn(`  ! Cloudinary upload failed for ${m.filename}, keeping original URL:`, err instanceof Error ? err.message : err);
    }
  }
  return { ...base, provider: "external", public_id: `legacy/${m.filename}`, url: sourceUrl };
}

async function main() {
  console.log(`Source: ${SOURCE}${DRY ? "  (dry run)" : ""}\nImages: ${useCloudinary ? "uploading to Cloudinary" : "keeping original URLs (Cloudinary not configured)"}`);

  const [categories, teams, players, tournaments, tags, posts] = await Promise.all([
    fetchAll("categories"), fetchAll("teams"), fetchAll("players"), fetchAll("tournaments"), fetchAll("tags"), fetchAll("posts", 1),
  ]);
  console.log(`Fetched: ${posts.length} posts, ${categories.length} categories, ${teams.length} teams, ${players.length} players, ${tournaments.length} tournaments, ${tags.length} tags`);

  const catIds = await upsert("categories", categories.map((c, i) => ({ legacy_id: c.id, name: c.name, slug: c.slug, description: c.description ?? null, seo_description: c.seoDescription ?? null, sort_order: (i + 1) * 10 })));
  const teamIds = await upsert("teams", teams.map((t) => ({ legacy_id: t.id, name: t.name, slug: t.slug, short_name: t.shortName ?? null, kind: FRANCHISES.has(String(t.slug)) ? "franchise" : "international", description: t.description ?? null })));
  const playerIds = await upsert("players", players.map((p) => ({ legacy_id: p.id, name: p.name, slug: p.slug, role: p.role ?? null, batting_style: p.battingStyle ?? null, bowling_style: p.bowlingStyle ?? null, bio: typeof p.bio === "string" ? p.bio : null })));
  const tournamentIds = await upsert("tournaments", tournaments.map((t) => ({ legacy_id: t.id, name: t.name, slug: t.slug, cricket_format: TOURNAMENT_FORMAT[String(t.slug)] ?? null })));
  const tagIds = await upsert("tags", tags.map((t) => ({ name: t.name, slug: t.slug })), "slug");

  // Media: only images actually used as featured images.
  const mediaRows: Record<string, unknown>[] = [];
  const seenMedia = new Set<number>();
  for (const [i, p] of posts.entries()) {
    const m = p.featuredImage as LegacyMedia | null;
    if (!m || typeof m !== "object" || seenMedia.has(m.id)) continue;
    seenMedia.add(m.id);
    mediaRows.push(await migrateMedia(m, String(p.title)));
    if (useCloudinary && (i + 1) % 25 === 0) console.log(`  images ${i + 1}/${posts.length}`);
  }
  const mediaIds = await upsert("media", mediaRows);

  const ref = (v: unknown) => (v && typeof v === "object" ? (v as { id: number }).id : (v as number | null));
  const articleRows = posts.map((p) => {
    const html = lexicalToHtml((p.body as { root?: never } | null)?.root);
    const text = htmlToText(html);
    const words = countWords(text);
    const tweet = p.sourceTweetId ? String(p.sourceTweetId) : null;
    return {
      legacy_id: p.id,
      title: p.title,
      slug: p.slug,
      summary: p.excerpt ?? null,
      body_html: html,
      body_text: text,
      status: p.status === "published" ? "published" : "draft",
      published_at: p.publishedAt ?? null,
      created_at: p.createdAt,
      primary_category_id: catIds.get(ref(p.primaryCategory) ?? -1) ?? null,
      hero_media_id: mediaIds.get(ref(p.featuredImage) ?? -1) ?? null,
      author_name: (p.author as { name?: string } | null)?.name ?? "Selfless Cricket",
      source_x_post_id: tweet,
      source_url: tweet ? `https://x.com/${X_HANDLE}/status/${tweet}` : null,
      legacy_views: Number(p.views ?? 0),
      word_count: words,
      reading_minutes: readingMinutes(words),
    };
  });
  const articleIds = await upsert("articles", articleRows);

  // Relations are replaced wholesale for migrated articles, so re-runs stay exact.
  if (!DRY) {
    const links = (table: string, col: string, field: string, ids: Map<number, string>) =>
      posts.flatMap((p) => ((p[field] as unknown[]) ?? []).map((x) => ({ article_id: articleIds.get(p.id)!, [col]: ids.get(ref(x) ?? -1) })).filter((r) => r.article_id && r[col]));
    const allIds = [...articleIds.values()];
    for (const [table, col, field, ids] of [
      ["article_categories", "category_id", "categories", catIds],
      ["article_teams", "team_id", "teams", teamIds],
      ["article_players", "player_id", "players", playerIds],
      ["article_tournaments", "tournament_id", "tournaments", tournamentIds],
    ] as const) {
      for (let i = 0; i < allIds.length; i += 200) await db.from(table).delete().in("article_id", allIds.slice(i, i + 200));
      const rows = links(table, col, field, ids);
      for (let i = 0; i < rows.length; i += 500) {
        const { error } = await db.from(table).insert(rows.slice(i, i + 500));
        if (error) throw new Error(`${table}: ${error.message}`);
      }
      console.log(`  ${table}: ${rows.length}`);
    }
    // Primary category must also be in article_categories.
    const primaries = articleRows.filter((a) => a.primary_category_id).map((a) => ({ article_id: articleIds.get(a.legacy_id)!, category_id: a.primary_category_id! }));
    await db.from("article_categories").upsert(primaries, { onConflict: "article_id,category_id", ignoreDuplicates: true });

    // One homepage section per category, in the old site's order (only if none exist yet).
    const { count } = await db.from("homepage_sections").select("id", { count: "exact", head: true }).eq("kind", "category");
    if (!count) {
      const rows = categories.map((c, i) => ({ kind: "category", title: c.name, category_id: catIds.get(c.id), item_limit: 5, sort_order: 60 + i }));
      await db.from("homepage_sections").insert(rows);
    }
  }

  // Verification: counts must match the source exactly.
  if (!DRY) {
    const { count: n } = await db.from("articles").select("id", { count: "exact", head: true }).not("legacy_id", "is", null);
    console.log(`\nVerification: ${n}/${posts.length} legacy articles in Supabase${n === posts.length ? " ✓" : " ✗ MISMATCH"}`);
    if (n !== posts.length) process.exitCode = 1;
  }
  console.log(`Done. Articles ${articleRows.length}, media ${mediaRows.length}, categories ${categories.length}, teams ${teams.length}, players ${players.length}, tournaments ${tournaments.length}, tags ${tagIds.size || tags.length}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

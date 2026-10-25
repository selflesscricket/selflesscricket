/**
 * Copies every image the site uses into the project's own Supabase Storage bucket, so nothing is
 * loaded from the old site:
 *   - media rows still pointing at another host (legacy article images) → downloaded, optimised, re-pointed
 *   - platform mockups and partner logos (public/brand) → uploaded, and referenced from site settings
 * Safe to re-run: already-moved images are skipped, uploads use fixed paths.
 *
 *   npx tsx scripts/move-images-to-storage.mts
 */
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import sharp from "sharp";

config({ path: ".env.local" });
const URL_BASE = process.env.SUPABASE_URL!;
const db = createClient(URL_BASE, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const BUCKET = "media";
const ownPrefix = `${URL_BASE}/storage/v1/object/public/${BUCKET}/`;

async function put(path: string, input: Buffer): Promise<{ url: string; width: number; height: number; bytes: number }> {
  const out = await sharp(input).rotate().resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const { error } = await db.storage.from(BUCKET).upload(path, out.data, { contentType: "image/webp", cacheControl: "31536000", upsert: true });
  if (error) throw new Error(`${path}: ${error.message}`);
  return { url: ownPrefix + path, width: out.info.width, height: out.info.height, bytes: out.info.size };
}

// 1. Media rows that still live on another host.
const { data: rows, error } = await db.from("media").select("id, url, public_id").not("url", "like", `${ownPrefix}%`).not("url", "like", "https://res.cloudinary.com/%").limit(5000);
if (error) throw error;
console.log(`${rows!.length} images to move`);
let moved = 0;
let failed = 0;
for (let i = 0; i < rows!.length; i += 6) {
  await Promise.all(
    rows!.slice(i, i + 6).map(async (m: { id: string; url: string; public_id: string | null }) => {
      try {
        const res = await fetch(m.url, { signal: AbortSignal.timeout(30_000) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const name = (m.url.split("/").pop() ?? m.id).replace(/\.[a-z0-9]+$/i, "").replace(/[^a-zA-Z0-9-_]+/g, "-");
        const path = `legacy/${name}.webp`;
        const stored = await put(path, Buffer.from(await res.arrayBuffer()));
        const { error: e } = await db
          .from("media")
          .update({ provider: "external", url: stored.url, public_id: `storage:${path}`, width: stored.width, height: stored.height, bytes: stored.bytes, format: "webp" })
          .eq("id", m.id);
        if (e) throw e;
        moved++;
      } catch (err) {
        failed++;
        console.warn(`  ! ${m.url}: ${err instanceof Error ? err.message : err}`);
      }
    }),
  );
  if ((i / 6) % 5 === 0) console.log(`  ${Math.min(i + 6, rows!.length)}/${rows!.length}`);
}
console.log(`Moved ${moved}, failed ${failed}.`);

// 2. Brand images used by the homepage and About page, referenced from settings.about.
const brand = async (file: string) => (await put(`brand/${file.replace(/\.[a-z]+$/, "")}.webp`, await readFile(`public/brand/${file}`))).url;
const mockups: Record<string, string> = {
  x: await brand("mockup-x.png"),
  instagram: await brand("mockup-instagram.png"),
  threads: await brand("mockup-threads.png"),
};
const logos: Record<string, string> = {};
for (const b of ["swiggy", "probo", "polymarket", "sportsclaus", "netflix", "oddsplay"]) logos[b] = await brand(`brand-${b}.webp`);

const { data: aboutRow } = await db.from("site_settings").select("value").eq("key", "about").single();
type Figure = { label: string; value: string; image?: string };
const about = aboutRow!.value as { platforms: Figure[]; stats: Figure[]; collaborators: (string | { name: string; logo?: string })[] };
const mockupFor = (label: string) => {
  const l = label.toLowerCase();
  return l.includes("insta") ? mockups.instagram : l.includes("thread") ? mockups.threads : l.includes("twitter") || l === "x" ? mockups.x : undefined;
};
about.platforms = about.platforms.map((p) => ({ ...p, image: p.image ?? mockupFor(p.label) }));
about.collaborators = about.collaborators.map((c) => {
  const name = typeof c === "string" ? c : c.name;
  const existing = typeof c === "string" ? undefined : c.logo;
  return { name, logo: existing ?? logos[name.toLowerCase().replace(/[^a-z0-9]/g, "")] };
});
const { error: se } = await db.from("site_settings").update({ value: about }).eq("key", "about");
if (se) throw se;
console.log("Brand images stored and linked in settings.");

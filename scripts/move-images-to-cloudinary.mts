/**
 * Moves every image from Supabase Storage to Cloudinary and re-points the database at it:
 *   - media rows (article images, uploads)  → provider "cloudinary", public_id, secure_url
 *   - settings.about mockups and partner logos
 * Run after adding CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET to .env.local.
 * Safe to re-run: rows already on Cloudinary are skipped. Storage copies are kept unless --delete is passed.
 *
 *   npx tsx scripts/move-images-to-cloudinary.mts [--delete]
 */
import { createClient } from "@supabase/supabase-js";
import { v2 as cloudinary } from "cloudinary";
import { config } from "dotenv";

config({ path: ".env.local" });
const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
  console.error("Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to .env.local first.");
  process.exit(1);
}
cloudinary.config({ cloud_name: CLOUDINARY_CLOUD_NAME, api_key: CLOUDINARY_API_KEY, api_secret: CLOUDINARY_API_SECRET, secure: true });
const db = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const DELETE = process.argv.includes("--delete");
const storagePrefix = `${SUPABASE_URL}/storage/v1/object/public/media/`;

async function toCloudinary(url: string, path: string) {
  const publicId = `selfless-cricket/${path.replace(/\.[a-z0-9]+$/i, "")}`;
  return cloudinary.uploader.upload(url, { public_id: publicId, overwrite: true, resource_type: "image" });
}

// 1. Media rows.
const { data: rows, error } = await db.from("media").select("id, url, public_id").like("url", `${storagePrefix}%`).limit(10000);
if (error) throw error;
console.log(`${rows!.length} images to move to Cloudinary`);
const movedPaths: string[] = [];
let moved = 0;
let failed = 0;
for (let i = 0; i < rows!.length; i += 6) {
  await Promise.all(
    rows!.slice(i, i + 6).map(async (m: { id: string; url: string }) => {
      const path = m.url.slice(storagePrefix.length);
      try {
        const up = await toCloudinary(m.url, path);
        const { error: e } = await db
          .from("media")
          .update({ provider: "cloudinary", public_id: up.public_id, url: up.secure_url, width: up.width, height: up.height, bytes: up.bytes, format: up.format })
          .eq("id", m.id);
        if (e) throw e;
        movedPaths.push(path);
        moved++;
      } catch (err) {
        failed++;
        console.warn(`  ! ${path}: ${err instanceof Error ? err.message : err}`);
      }
    }),
  );
  if ((i / 6) % 5 === 0) console.log(`  ${Math.min(i + 6, rows!.length)}/${rows!.length}`);
}
console.log(`Moved ${moved}, failed ${failed}.`);

// 2. Images referenced from settings (platform mockups, partner logos).
const { data: aboutRow } = await db.from("site_settings").select("value").eq("key", "about").single();
type About = { platforms: { label: string; value: string; image?: string }[]; stats: unknown[]; collaborators: { name: string; logo?: string }[] };
const about = aboutRow!.value as About;
const swap = async (url?: string) => {
  if (!url?.startsWith(storagePrefix)) return url;
  const path = url.slice(storagePrefix.length);
  const up = await toCloudinary(url, path);
  movedPaths.push(path);
  return up.secure_url;
};
for (const p of about.platforms) p.image = await swap(p.image);
for (const c of about.collaborators) c.logo = await swap(c.logo);
await db.from("site_settings").update({ value: about }).eq("key", "about");
console.log("Settings images moved.");

if (DELETE && movedPaths.length) {
  for (let i = 0; i < movedPaths.length; i += 100) await db.storage.from("media").remove(movedPaths.slice(i, i + 100));
  console.log(`Deleted ${movedPaths.length} copies from Supabase Storage.`);
}

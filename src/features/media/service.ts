import "server-only";
import { assertRemoteImageUrl } from "@/lib/remote-media";
import { integrations } from "@/lib/env";
import { uploadFromUrl, UPLOAD_FOLDER } from "@/lib/cloudinary";
import { downloadImage, STORAGE_PREFIX, storeImage } from "@/lib/storage";
import { db } from "@/lib/supabase/server";

export type MediaItem = {
  id: string;
  url: string;
  alt: string;
  caption: string | null;
  width: number | null;
  height: number | null;
  format: string | null;
  bytes: number | null;
  provider: "cloudinary" | "external";
  public_id: string | null;
  created_at: string;
};

export const MEDIA_COLUMNS = "id, url, alt, caption, width, height, format, bytes, provider, public_id, created_at";

/**
 * Copies a remote image into our own storage: Cloudinary when configured, otherwise the project's
 * Supabase Storage bucket. The site never hot-links images from other sites. Idempotent per publicId.
 */
export async function importRemoteImage(rawUrl: string, publicId: string, alt: string): Promise<MediaItem | null> {
  const url = assertRemoteImageUrl(rawUrl);
  const fullId = `${UPLOAD_FOLDER}/${publicId}`;
  const storageId = `${STORAGE_PREFIX}${publicId}.webp`;
  const { data: existing } = await db().from("media").select(MEDIA_COLUMNS).in("public_id", [fullId, storageId]).limit(1).maybeSingle();
  if (existing) return existing as MediaItem;

  if (integrations.cloudinary()) {
    try {
      const up = await uploadFromUrl(url, publicId);
      const { data } = await db()
        .from("media")
        .insert({ provider: "cloudinary", public_id: up.public_id, url: up.secure_url, width: up.width, height: up.height, format: up.format, bytes: up.bytes, alt })
        .select(MEDIA_COLUMNS)
        .single();
      return data as MediaItem;
    } catch (err) {
      console.error("cloudinary import failed, using Supabase Storage", err instanceof Error ? err.message : err);
    }
  }
  const dir = publicId.includes("/") ? publicId.slice(0, publicId.lastIndexOf("/")) : "imports";
  const base = publicId.split("/").pop()!;
  const stored = await storeImage(await downloadImage(url), dir, base, true);
  const { data } = await db()
    .from("media")
    .upsert({ provider: "external", public_id: `${STORAGE_PREFIX}${stored.path}`, url: stored.url, width: stored.width, height: stored.height, format: stored.format, bytes: stored.bytes, alt }, { onConflict: "public_id" })
    .select(MEDIA_COLUMNS)
    .single();
  return (data as MediaItem) ?? null;
}

/** Where an asset is used, so deletion can be refused while anything still points at it. */
export async function mediaUsage(id: string): Promise<number> {
  const counts = await Promise.all([
    db().from("articles").select("id", { count: "exact", head: true }).or(`hero_media_id.eq.${id},social_media_id.eq.${id}`),
    db().from("players").select("id", { count: "exact", head: true }).eq("photo_id", id),
    db().from("teams").select("id", { count: "exact", head: true }).eq("logo_id", id),
    db().from("tournaments").select("id", { count: "exact", head: true }).eq("logo_id", id),
  ]);
  const { data: m } = await db().from("media").select("url").eq("id", id).maybeSingle();
  let inBody = 0;
  if (m?.url) {
    const { count } = await db().from("articles").select("id", { count: "exact", head: true }).ilike("body_html", `%${m.url.split("/").pop()}%`);
    inBody = count ?? 0;
  }
  return counts.reduce((sum, r) => sum + (r.count ?? 0), 0) + inBody;
}

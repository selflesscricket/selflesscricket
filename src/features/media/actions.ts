"use server";

import { z } from "zod";
import { refreshEverything } from "@/lib/cache";
import { audit, requireAdmin } from "@/lib/auth/session";
import { ALLOWED_FORMATS, CloudinaryNotConfiguredError, deleteAsset, deleteVideoAsset, getAsset, getVideoAsset, MAX_UPLOAD_BYTES, prepareVideo, MAX_VIDEO_BYTES, signUpload, signVideoUpload, UPLOAD_FOLDER, VIDEO_FOLDER, VIDEO_FORMATS, videoUrls } from "@/lib/cloudinary";
import { deleteStoredImage, MAX_IMAGE_BYTES, STORAGE_PREFIX, storeImage } from "@/lib/storage";
import { db } from "@/lib/supabase/server";
import { MEDIA_COLUMNS, mediaUsage, type MediaItem } from "./service";

export async function listMediaAction(input: { q?: string; page?: number }): Promise<{ items: MediaItem[]; pages: number }> {
  await requireAdmin();
  const page = Math.max(1, input.page ?? 1);
  const size = 24;
  let q = db().from("media").select(MEDIA_COLUMNS, { count: "exact" }).order("created_at", { ascending: false });
  if (input.q?.trim()) q = q.ilike("alt", `%${input.q.trim().replace(/[%_\\]/g, (c) => `\\${c}`)}%`);
  const { data, count } = await q.range((page - 1) * size, page * size - 1);
  return { items: (data ?? []) as MediaItem[], pages: Math.max(1, Math.ceil((count ?? 0) / size)) };
}

export async function uploadSignatureAction(): Promise<
  { ok: true; params: ReturnType<typeof signUpload>; maxBytes: number; formats: string[] } | { ok: false; error: string; useStorage?: boolean }
> {
  await requireAdmin();
  try {
    return { ok: true, params: signUpload(), maxBytes: MAX_UPLOAD_BYTES, formats: ALLOWED_FORMATS };
  } catch (err) {
    // No Cloudinary yet: the browser falls back to uploadToStorageAction (our Supabase Storage bucket).
    if (err instanceof CloudinaryNotConfiguredError) return { ok: false, error: "Cloudinary is not configured.", useStorage: true };
    throw err;
  }
}

/** Server-side upload into Supabase Storage, used until Cloudinary is configured. */
export async function uploadToStorageAction(form: FormData): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const file = form.get("file");
  const alt = String(form.get("alt") ?? "").trim().slice(0, 300);
  if (!(file instanceof File)) return { ok: false, error: "Choose an image to upload." };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, error: `That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB.` };
  try {
    const stored = await storeImage(Buffer.from(await file.arrayBuffer()), "uploads", file.name);
    const { data, error } = await db()
      .from("media")
      .insert({ provider: "external", public_id: `${STORAGE_PREFIX}${stored.path}`, url: stored.url, width: stored.width, height: stored.height, format: stored.format, bytes: stored.bytes, alt })
      .select(MEDIA_COLUMNS)
      .single();
    if (error) return { ok: false, error: error.message };
    await audit(admin.id, "media.upload", "media", data.id);
    return { ok: true, item: data as MediaItem };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "Upload failed." };
  }
}

const registerSchema = z.object({
  publicId: z.string().startsWith(`${UPLOAD_FOLDER}/`).max(255),
  alt: z.string().trim().max(300).default(""),
  caption: z.string().trim().max(300).optional(),
});

/** Called after the browser finishes uploading; verifies the asset with Cloudinary before saving it. */
export async function registerUploadAction(input: z.input<typeof registerSchema>): Promise<{ ok: true; item: MediaItem } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Upload could not be verified." };
  const asset = await getAsset(parsed.data.publicId).catch(() => null);
  if (!asset) return { ok: false, error: "Upload could not be found on Cloudinary." };
  if (asset.bytes > MAX_UPLOAD_BYTES || !ALLOWED_FORMATS.includes(asset.format)) {
    await deleteAsset(asset.public_id).catch(() => {});
    return { ok: false, error: `Images must be ${ALLOWED_FORMATS.join(", ")} and under ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` };
  }
  const { data, error } = await db()
    .from("media")
    .upsert(
      { provider: "cloudinary", public_id: asset.public_id, url: asset.secure_url, width: asset.width, height: asset.height, format: asset.format, bytes: asset.bytes, alt: parsed.data.alt, caption: parsed.data.caption ?? null },
      { onConflict: "public_id" },
    )
    .select(MEDIA_COLUMNS)
    .single();
  if (error) return { ok: false, error: error.message };
  await audit(admin.id, "media.upload", "media", data.id);
  return { ok: true, item: data as MediaItem };
}

export async function updateMediaAction(input: { id: string; alt: string; caption?: string }): Promise<{ ok: boolean; error?: string }> {
  await requireAdmin();
  const p = z.object({ id: z.string().uuid(), alt: z.string().trim().max(300), caption: z.string().trim().max(300).optional() }).safeParse(input);
  if (!p.success) return { ok: false, error: "Invalid details." };
  const { error } = await db().from("media").update({ alt: p.data.alt, caption: p.data.caption || null }).eq("id", p.data.id);
  refreshEverything();
  return { ok: !error, error: error?.message };
}

export async function deleteMediaAction(id: string): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const mid = z.string().uuid().parse(id);
  const used = await mediaUsage(mid);
  if (used > 0) return { ok: false, error: `This image is used in ${used} place${used === 1 ? "" : "s"}. Replace it there first.` };
  const { data } = await db().from("media").select("provider, public_id").eq("id", mid).maybeSingle();
  if (data?.provider === "cloudinary" && data.public_id) {
    await deleteAsset(data.public_id).catch((e) => console.error("cloudinary delete failed", e instanceof Error ? e.message : e));
  }
  if (data?.public_id?.startsWith(STORAGE_PREFIX)) {
    await deleteStoredImage(data.public_id).catch((e) => console.error("storage delete failed", e instanceof Error ? e.message : e));
  }
  await db().from("media").delete().eq("id", mid);
  await audit(admin.id, "media.delete", "media", mid);
  refreshEverything();
  return { ok: true };
}

export async function videoUploadSignatureAction(): Promise<{ ok: true; params: ReturnType<typeof signVideoUpload>; maxBytes: number; formats: string[] } | { ok: false; error: string }> {
  await requireAdmin();
  try {
    return { ok: true, params: signVideoUpload(), maxBytes: MAX_VIDEO_BYTES, formats: VIDEO_FORMATS };
  } catch (err) {
    if (err instanceof CloudinaryNotConfiguredError) return { ok: false, error: "Video uploads need Cloudinary to be connected." };
    throw err;
  }
}

/** Verifies an uploaded video with Cloudinary and returns the URLs to embed. */
export async function registerVideoAction(publicId: string): Promise<{ ok: true; src: string; poster: string } | { ok: false; error: string }> {
  const admin = await requireAdmin();
  if (!z.string().startsWith(`${VIDEO_FOLDER}/`).max(255).safeParse(publicId).success) return { ok: false, error: "Upload could not be verified." };
  const asset = await getVideoAsset(publicId).catch(() => null);
  if (!asset) return { ok: false, error: "Upload could not be found on Cloudinary." };
  if (asset.bytes > MAX_VIDEO_BYTES || !VIDEO_FORMATS.includes(asset.format)) {
    await deleteVideoAsset(asset.public_id).catch(() => {});
    return { ok: false, error: `Videos must be ${VIDEO_FORMATS.join(", ")} and under ${MAX_VIDEO_BYTES / 1024 / 1024} MB.` };
  }
  // Best effort: if this fails, Cloudinary still creates the versions on first view.
  await prepareVideo(asset.public_id).catch((err) => console.error("video prepare failed", err instanceof Error ? err.message : err));
  await audit(admin.id, "media.video_upload", "media", undefined, { publicId: asset.public_id });
  return { ok: true, ...videoUrls(asset) };
}

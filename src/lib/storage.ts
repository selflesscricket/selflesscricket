import "server-only";
import { randomBytes } from "node:crypto";
import { env } from "@/lib/env";
import { db } from "@/lib/supabase/server";

/**
 * Image storage in the project's own Supabase Storage bucket ("media", public read).
 * Used whenever Cloudinary is not configured, so every image the site shows lives in our own project.
 * Images are normalised on the way in: EXIF-rotated, capped at 2000px wide and saved as WebP.
 */
export const BUCKET = "media";
export const STORAGE_PREFIX = "storage:";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

const SIGNATURES: [string, (b: Buffer) => boolean][] = [
  ["jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ["png", (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))],
  ["gif", (b) => b.subarray(0, 4).toString("ascii") === "GIF8"],
  ["webp", (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP"],
  ["avif", (b) => b.subarray(4, 12).toString("ascii").startsWith("ftypavi")],
];

/** Checks the file's actual bytes, not the name or browser-reported type. */
export function detectImage(buf: Buffer): string | null {
  return SIGNATURES.find(([, test]) => buf.length > 12 && test(buf))?.[0] ?? null;
}

export type StoredImage = { path: string; url: string; width: number; height: number; bytes: number; format: string };

/**
 * Validates, optimises and stores an image. Returns its public URL and dimensions.
 * With fixedName the path is deterministic (re-running an import overwrites instead of duplicating).
 */
export async function storeImage(input: Buffer, folder: string, name?: string, fixedName = false): Promise<StoredImage> {
  if (input.length > MAX_IMAGE_BYTES) throw new Error("Images must be under 10 MB.");
  if (!detectImage(input)) throw new Error("That file is not a supported image (JPG, PNG, WebP, GIF or AVIF).");

  // Loaded only when this fallback runs (Cloudinary is the normal path). Cloudflare Workers can't run sharp,
  // so the module name is kept out of the bundle.
  const sharpModule = "sharp";
  const sharp = ((await import(/* webpackIgnore: true */ sharpModule)) as { default: (typeof import("sharp"))["default"] }).default;
  const out = await sharp(input, { animated: false }).rotate().resize({ width: 2000, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  const safe = (name ?? randomBytes(6).toString("hex")).toLowerCase().replace(/\.[a-z0-9]+$/, "").replace(/[^a-z0-9-]+/g, "-").slice(0, 60) || "image";
  const path = fixedName ? `${folder}/${safe}.webp` : `${folder}/${safe}-${randomBytes(3).toString("hex")}.webp`;

  const { error } = await db().storage.from(BUCKET).upload(path, out.data, { contentType: "image/webp", cacheControl: "31536000", upsert: fixedName });
  if (error) throw new Error(`Image upload failed: ${error.message}`);
  return { path, url: publicUrl(path), width: out.info.width, height: out.info.height, bytes: out.info.size, format: "webp" };
}

export function publicUrl(path: string): string {
  return `${env().SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;
}

export async function deleteStoredImage(publicId: string): Promise<void> {
  if (!publicId.startsWith(STORAGE_PREFIX)) return;
  await db().storage.from(BUCKET).remove([publicId.slice(STORAGE_PREFIX.length)]);
}

/** Downloads a remote image (with a timeout and size cap) so it can be stored locally. */
export async function downloadImage(url: string): Promise<Buffer> {
  // Redirects are refused so an allowed host can't bounce the request somewhere internal.
  const res = await fetch(url, { signal: AbortSignal.timeout(20_000), redirect: "error", headers: { "user-agent": "SelflessCricketBot/1.0" } });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  const len = Number(res.headers.get("content-length") ?? 0);
  if (len > MAX_IMAGE_BYTES) throw new Error("Remote image is larger than 10 MB.");
  // Size is enforced while reading too, in case the server sends no (or a false) Content-Length.
  const chunks: Uint8Array[] = [];
  let total = 0;
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    total += chunk.byteLength;
    if (total > MAX_IMAGE_BYTES) throw new Error("Remote image is larger than 10 MB.");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { integrations } from "@/lib/env";
import { assertRemoteVideoUrl } from "@/lib/remote-media";

export const UPLOAD_FOLDER = "selfless-cricket";
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ALLOWED_FORMATS = ["jpg", "jpeg", "png", "webp", "gif", "avif"];

export class CloudinaryNotConfiguredError extends Error {
  constructor() {
    super("Cloudinary is not configured (CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET).");
  }
}

function client() {
  if (!integrations.cloudinary()) throw new CloudinaryNotConfiguredError();
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}

/**
 * Signature for a direct browser → Cloudinary upload. The signature pins the folder and allowed
 * formats, so a leaked signature cannot be reused to upload elsewhere; it also expires after an hour.
 */
export function signUpload() {
  const c = client();
  const timestamp = Math.round(Date.now() / 1000);
  const params = { timestamp, folder: UPLOAD_FOLDER, allowed_formats: ALLOWED_FORMATS.join(",") };
  const signature = c.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);
  return { ...params, signature, apiKey: process.env.CLOUDINARY_API_KEY!, cloudName: process.env.CLOUDINARY_CLOUD_NAME! };
}

/** Looks the asset up server-side, so we never trust sizes/URLs reported by the browser. */
export async function getAsset(publicId: string) {
  return (await client().api.resource(publicId, { resource_type: "image" })) as UploadApiResponse;
}

export async function deleteAsset(publicId: string) {
  await client().uploader.destroy(publicId, { resource_type: "image", invalidate: true });
}

/** Server-side upload from a remote URL (migration, X import). */
export async function uploadFromUrl(url: string, publicId: string): Promise<UploadApiResponse> {
  return client().uploader.upload(url, { folder: UPLOAD_FOLDER, public_id: publicId, overwrite: false, resource_type: "image" });
}

export const VIDEO_FOLDER = `${UPLOAD_FOLDER}/videos`;
export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const VIDEO_FORMATS = ["mp4", "mov", "webm", "m4v"];

/** Signature for a direct browser → Cloudinary video upload (pinned to the videos folder and formats). */
export function signVideoUpload() {
  const c = client();
  const timestamp = Math.round(Date.now() / 1000);
  const params = { timestamp, folder: VIDEO_FOLDER, allowed_formats: VIDEO_FORMATS.join(",") };
  const signature = c.utils.api_sign_request(params, process.env.CLOUDINARY_API_SECRET!);
  return { ...params, signature, apiKey: process.env.CLOUDINARY_API_KEY!, cloudName: process.env.CLOUDINARY_CLOUD_NAME! };
}

export async function getVideoAsset(publicId: string) {
  return (await client().api.resource(publicId, { resource_type: "video" })) as UploadApiResponse;
}

export async function deleteVideoAsset(publicId: string) {
  await client().uploader.destroy(publicId, { resource_type: "video", invalidate: true });
}

/**
 * The exact versions videoUrls() links to. Cloudinary otherwise creates them on the first view, and that first
 * response can be a partly converted file (wrong length, no sound). Preparing them up front avoids that.
 */
const VIDEO_EAGER = [
  { quality: "auto", video_codec: "auto", format: "mp4" },
  { start_offset: 1, format: "jpg" },
];

/** Server-side video upload from a remote URL (X import). Delivered as H.264 MP4 so every browser plays it. */
export async function uploadVideoFromUrl(url: string, publicId: string): Promise<UploadApiResponse> {
  return client().uploader.upload(assertRemoteVideoUrl(url), { folder: VIDEO_FOLDER, public_id: publicId, overwrite: false, resource_type: "video", eager: VIDEO_EAGER, eager_async: false });
}

/** Prepares the playable versions of a video that was uploaded straight from the browser. */
export async function prepareVideo(publicId: string) {
  await client().uploader.explicit(publicId, { type: "upload", resource_type: "video", eager: VIDEO_EAGER, eager_async: false });
}

/** Playable MP4 and a poster frame for a Cloudinary video. */
export function videoUrls(asset: { secure_url: string }) {
  const base = asset.secure_url.replace(/\.[a-z0-9]+$/i, "");
  return { src: `${base.replace("/video/upload/", "/video/upload/q_auto,vc_auto/")}.mp4`, poster: `${base.replace("/video/upload/", "/video/upload/so_1/")}.jpg` };
}

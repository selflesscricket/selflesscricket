"use client";

import { useState } from "react";
import { registerUploadAction, registerVideoAction, uploadSignatureAction, uploadToStorageAction, videoUploadSignatureAction } from "@/features/media/actions";
import type { MediaItem } from "@/features/media/service";

/** Signed direct upload to Cloudinary with progress, then server-side verification and registration. */
export function useUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File, alt = ""): Promise<MediaItem | null> => {
    setError(null);
    // Busy from the first moment (getting the upload permission takes a second), so a second click can't start another.
    setProgress(0);
    try {
      return await uploadImage(file, alt);
    } catch {
      setError("Upload failed. Check your connection and try again.");
      return null;
    } finally {
      setProgress(null);
    }
  };

  const uploadImage = async (file: File, alt: string): Promise<MediaItem | null> => {
    const sig = await uploadSignatureAction();
    if (!sig.ok && sig.useStorage) {
      // No Cloudinary yet: upload through the server into the Supabase Storage bucket.
      if (file.size > 10 * 1024 * 1024) {
        setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB.`);
        return null;
      }
      setProgress(30);
      const form = new FormData();
      form.append("file", file);
      form.append("alt", alt || file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
      const res = await uploadToStorageAction(form);
      setProgress(null);
      if (!res.ok) {
        setError(res.error);
        return null;
      }
      return res.item;
    }
    if (!sig.ok) {
      setError(sig.error);
      return null;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!sig.formats.includes(ext) && !sig.formats.some((f) => file.type === `image/${f}`)) {
      setError(`Unsupported file type. Use ${sig.formats.join(", ")}.`);
      return null;
    }
    if (file.size > sig.maxBytes) {
      setError(`That file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is ${sig.maxBytes / 1024 / 1024} MB.`);
      return null;
    }

    const form = new FormData();
    form.append("file", file);
    form.append("api_key", sig.params.apiKey);
    form.append("timestamp", String(sig.params.timestamp));
    form.append("signature", sig.params.signature);
    form.append("folder", sig.params.folder);
    form.append("allowed_formats", sig.params.allowed_formats);

    setProgress(0);
    const publicId = await new Promise<string | null>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.params.cloudName}/image/upload`);
      xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => {
        try {
          const body = JSON.parse(xhr.responseText) as { public_id?: string; error?: { message: string } };
          if (xhr.status >= 200 && xhr.status < 300 && body.public_id) resolve(body.public_id);
          else {
            setError(body.error?.message ?? "Upload failed.");
            resolve(null);
          }
        } catch {
          setError("Upload failed.");
          resolve(null);
        }
      };
      xhr.onerror = () => {
        setError("Network error during upload.");
        resolve(null);
      };
      xhr.send(form);
    });
    if (!publicId) {
      setProgress(null);
      return null;
    }
    const reg = await registerUploadAction({ publicId, alt: alt || file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") });
    setProgress(null);
    if (!reg.ok) {
      setError(reg.error);
      return null;
    }
    return reg.item;
  };

  return { upload, progress, error, setError };
}

/** Signed direct video upload to Cloudinary with progress; returns the playable MP4 and poster frame. */
export function useVideoUpload() {
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File): Promise<{ src: string; poster: string } | null> => {
    setError(null);
    setProgress(0); // busy straight away, while the upload permission is fetched
    try {
      return await uploadVideo(file);
    } catch {
      setError("Upload failed. Check your connection and try again.");
      return null;
    } finally {
      setProgress(null);
    }
  };

  const uploadVideo = async (file: File): Promise<{ src: string; poster: string } | null> => {
    const sig = await videoUploadSignatureAction();
    if (!sig.ok) {
      setError(sig.error);
      return null;
    }
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!sig.formats.includes(ext)) {
      setError(`Unsupported video type. Use ${sig.formats.join(", ")}.`);
      return null;
    }
    if (file.size > sig.maxBytes) {
      setError(`That video is ${(file.size / 1024 / 1024).toFixed(0)} MB. The limit is ${sig.maxBytes / 1024 / 1024} MB.`);
      return null;
    }
    const form = new FormData();
    form.append("file", file);
    form.append("api_key", sig.params.apiKey);
    form.append("timestamp", String(sig.params.timestamp));
    form.append("signature", sig.params.signature);
    form.append("folder", sig.params.folder);
    form.append("allowed_formats", sig.params.allowed_formats);
    setProgress(0);
    const publicId = await new Promise<string | null>((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `https://api.cloudinary.com/v1_1/${sig.params.cloudName}/video/upload`);
      xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
      xhr.onload = () => {
        try {
          const body = JSON.parse(xhr.responseText) as { public_id?: string; error?: { message: string } };
          if (xhr.status >= 200 && xhr.status < 300 && body.public_id) resolve(body.public_id);
          else {
            setError(body.error?.message ?? "Upload failed.");
            resolve(null);
          }
        } catch {
          setError("Upload failed.");
          resolve(null);
        }
      };
      xhr.onerror = () => {
        setError("Network error during upload.");
        resolve(null);
      };
      xhr.send(form);
    });
    if (!publicId) {
      setProgress(null);
      return null;
    }
    const reg = await registerVideoAction(publicId);
    setProgress(null);
    if (!reg.ok) {
      setError(reg.error);
      return null;
    }
    return { src: reg.src, poster: reg.poster };
  };

  return { upload, progress, error, setError };
}

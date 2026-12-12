"use server";

import { after } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { purgePages } from "@/lib/cdn";
import { z } from "zod";

import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";
import { normalizeHex } from "@/lib/theme";
import { safeImageSrc, safeUrl } from "@/lib/utils";
import { SETTINGS_TAG, settingsSchemas, type Settings, type SettingsKey } from "./queries";

/** Extra checks beyond the shape: URLs must be http(s), colors must be valid hex, etc. */
function validate<K extends SettingsKey>(key: K, value: Settings[K]): string | null {
  if (key === "appearance") {
    const v = value as Settings["appearance"];
    if (!normalizeHex(v.primary)) return "Enter a color like #0984e3.";
  }
  if (key === "social") {
    const v = value as Settings["social"];
    for (const k of ["x", "instagram", "threads", "youtube", "facebook", "whatsapp", "telegram"] as const) {
      if (v[k] && !safeUrl(v[k])) return `The ${k} link must be a full URL starting with https://`;
    }
    if (v.email && !z.string().email().safeParse(v.email).success) return "Enter a valid contact email.";
    if (v.legalEmail && !z.string().email().safeParse(v.legalEmail).success) return "Enter a valid legal email.";
  }
  if (key === "content") {
    const v = value as Settings["content"];
    if (v.tickerImage && !safeImageSrc(v.tickerImage)) return "The ticker photo must be an image from the media library.";
  }
  if (key === "ads") {
    const v = value as Settings["ads"];
    if (v.client && !/^ca-pub-\d{10,20}$/.test(v.client)) return "The AdSense publisher ID looks like ca-pub-1234567890123456.";
    if (Object.values(v.slots).some((s) => s && !/^\d{5,20}$/.test(s))) return "Ad slot IDs are numbers.";
  }
  if (key === "xImport") {
    const v = value as Settings["xImport"];
    if (v.account && !/^[A-Za-z0-9_]{1,15}$/.test(v.account)) return "That doesn't look like an X username.";
  }
  if (key === "navigation") {
    const v = value as Settings["navigation"];
    const links = [...v.headerLinks, ...v.browse, ...v.footer.flatMap((g) => g.links)];
    const bad = links.find((l) => !l.label.trim() || !(l.href.startsWith("/") || safeUrl(l.href)));
    if (bad) return `Every link needs a label and a path like /about or a full https:// address (check "${bad.label || bad.href}").`;
  }
  if (key === "notifications") {
    const v = value as Settings["notifications"];
    if (v.inquiryEmail && !z.string().email().safeParse(v.inquiryEmail).success) return "Enter a valid notification email.";
  }
  return null;
}

export async function saveSettingAction<K extends SettingsKey>(key: K, value: Settings[K]): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const schema = settingsSchemas[key];
  if (!schema) return { ok: false, error: "Unknown setting." };
  const parsed = schema.safeParse(value);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid value." };
  const data = parsed.data as Settings[K];
  if (key === "appearance") (data as Settings["appearance"]).primary = normalizeHex((data as Settings["appearance"]).primary)!;
  const problem = validate(key, data);
  if (problem) return { ok: false, error: problem };

  const { error } = await db().from("site_settings").upsert({ key, value: data });
  if (error) return { ok: false, error: error.message };
  // Logged after the response is sent, so the admin isn't kept waiting on it.
  after(() => audit(admin.id, `settings.${key}`, "site_settings", key));
  // Settings affect every page (theme, footer, SEO), so refresh them all.
  revalidateTag(SETTINGS_TAG);
  revalidatePath("/", "layout");
  purgePages();
  return { ok: true };
}

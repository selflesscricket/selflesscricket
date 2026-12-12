"use server";

import { revalidatePath } from "next/cache";
import { refreshRedirects } from "@/lib/cache";
import { purgePages } from "@/lib/cdn";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";

const path = z
  .string()
  .trim()
  .transform((v) => {
    // Accept full URLs on our own domains, keep only the path.
    try {
      return v.startsWith("http") ? new URL(v).pathname : v;
    } catch {
      return v;
    }
  })
  // "//host" would be read by browsers as another website, so a path must not start with two slashes.
  .refine((v) => /^\/(?!\/)[^\s?#\\]*$/.test(v), "Paths start with / and contain no spaces.");

const schema = z.object({
  from_path: path,
  to_path: z.union([path, z.string().url().refine((v) => /^https?:\/\//i.test(v), "Use a full https:// address.")]),
  status_code: z.union([z.literal(301), z.literal(302)]).default(301),
});

export async function saveRedirectAction(input: z.input<typeof schema>): Promise<{ ok: boolean; error?: string }> {
  const admin = await requireAdmin();
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message };
  const from = p.data.from_path.replace(/\/+$/, "") || "/";
  if (from === p.data.to_path) return { ok: false, error: "A redirect cannot point to itself." };
  if (from.startsWith("/sc-control") || from.startsWith("/api")) return { ok: false, error: "Admin and API paths cannot be redirected." };
  const { error } = await db().from("redirects").upsert({ ...p.data, from_path: from }, { onConflict: "from_path" });
  if (error) return { ok: false, error: error.message };
  await audit(admin.id, "redirect.save", "redirect", from);
  refreshRedirects();
  revalidatePath(from);
  purgePages();
  return { ok: true };
}

export async function deleteRedirectAction(id: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  await db().from("redirects").delete().eq("id", z.string().uuid().parse(id));
  await audit(admin.id, "redirect.delete", "redirect", id);
  refreshRedirects();
  purgePages();
  return { ok: true };
}

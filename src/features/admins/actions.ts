"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { emailSchema } from "@/lib/auth/otp";
import { audit, forgetSessions, requireAdmin } from "@/lib/auth/session";
import { isSuperOwner } from "@/lib/auth/super-owner";
import { db } from "@/lib/supabase/server";

type Result = { ok: boolean; error?: string };

/** Only the owner can change who may sign in. There is no self-registration. */
export async function addAdminAction(input: { email: string; name?: string; role: "owner" | "editor" }): Promise<Result> {
  const owner = await requireAdmin("owner");
  const p = z.object({ email: emailSchema, name: z.string().trim().max(80).optional(), role: z.enum(["owner", "editor"]) }).safeParse(input);
  if (!p.success) return { ok: false, error: "Enter a valid email address." };
  if (isSuperOwner(p.data.email) && p.data.role !== "owner") return { ok: false, error: "The super owner's role cannot be changed." };
  const { error } = await db().from("admin_users").upsert({ email: p.data.email, name: p.data.name || null, role: p.data.role, active: true }, { onConflict: "email" });
  if (error) return { ok: false, error: error.message };
  await audit(owner.id, "admin.add", "admin_user", p.data.email, { role: p.data.role });
  revalidatePath("/sc-control/settings");
  return { ok: true };
}

export async function setAdminActiveAction(id: string, active: boolean): Promise<Result> {
  const owner = await requireAdmin("owner");
  const uid = z.string().uuid().parse(id);
  if (uid === owner.id) return { ok: false, error: "You cannot remove your own access." };
  const { data: target } = await db().from("admin_users").select("email").eq("id", uid).maybeSingle();
  if (!target) return { ok: false, error: "That person was not found." };
  if (!active && isSuperOwner(target.email)) return { ok: false, error: "The super owner's access cannot be removed." };
  await db().from("admin_users").update({ active }).eq("id", uid);
  // Removing access ends their sessions immediately.
  if (!active) await db().from("admin_sessions").update({ revoked_at: new Date().toISOString() }).eq("admin_id", uid).is("revoked_at", null);
  forgetSessions();
  await audit(owner.id, active ? "admin.enable" : "admin.disable", "admin_user", uid);
  revalidatePath("/sc-control/settings");
  return { ok: true };
}

export async function revokeSessionAction(id: string): Promise<Result> {
  const admin = await requireAdmin();
  const sid = z.string().uuid().parse(id);
  // Editors can end their own sessions; owners can end anyone's except the super owner's.
  if (admin.role === "owner" && !isSuperOwner(admin.email)) {
    const { data: s } = await db().from("admin_sessions").select("admin:admin_users(email)").eq("id", sid).maybeSingle();
    const email = (s?.admin as { email?: string } | null)?.email;
    if (isSuperOwner(email)) return { ok: false, error: "The super owner's devices cannot be signed out by others." };
  }
  let q = db().from("admin_sessions").update({ revoked_at: new Date().toISOString() }).eq("id", sid);
  if (admin.role !== "owner") q = q.eq("admin_id", admin.id);
  await q;
  forgetSessions();
  await audit(admin.id, "session.revoke", "admin_session", sid);
  revalidatePath("/sc-control/settings");
  return { ok: true };
}

export async function revokeOtherSessionsAction(): Promise<Result> {
  const admin = await requireAdmin();
  await db().from("admin_sessions").update({ revoked_at: new Date().toISOString() }).eq("admin_id", admin.id).neq("id", admin.sessionId).is("revoked_at", null);
  forgetSessions();
  await audit(admin.id, "session.revoke_others");
  revalidatePath("/sc-control/settings");
  return { ok: true };
}

import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ipHash, randomToken, sha256 } from "@/lib/security";
import { db } from "@/lib/supabase/server";

export const SESSION_COOKIE = "sc_admin";
// Signed-in panel sessions last 3 days (sooner after 24 h without activity); signing out ends them at once.
const SESSION_DAYS = 3;
const IDLE_HOURS = 24;

export type Admin = { id: string; email: string; name: string | null; role: "owner" | "editor"; sessionId: string };

export async function createSession(adminId: string): Promise<void> {
  // A fresh token on every sign-in; any session this browser already had is ended (no session fixation).
  const previous = (await cookies()).get(SESSION_COOKIE)?.value;
  if (previous) {
    sessionMemo.delete(sha256(previous));
    await db().from("admin_sessions").update({ revoked_at: new Date().toISOString() }).eq("token_hash", sha256(previous)).is("revoked_at", null);
  }
  const token = randomToken();
  const h = await headers();
  const expires = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  const { error } = await db().from("admin_sessions").insert({
    admin_id: adminId,
    token_hash: sha256(token),
    user_agent: h.get("user-agent")?.slice(0, 300) ?? null,
    ip_hash: await ipHash(),
    expires_at: expires.toISOString(),
  });
  if (error) throw new Error("Could not create session");
  await db().from("admin_users").update({ last_login_at: new Date().toISOString() }).eq("id", adminId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    // Secure whenever the request came over HTTPS (always true on the live site). Browsers drop Secure
    // cookies on plain-HTTP origins, which would log the admin out on every click when testing over LAN.
    secure: (h.get("x-forwarded-proto") ?? "").split(",")[0].trim() === "https",
    sameSite: "lax",
    path: "/",
    expires,
  });
}

/**
 * Verified sessions are remembered in memory for a short time so admin navigation does not wait on a
 * database round trip for every click. Revoking a session (sign out, "sign out other devices", removing
 * an admin) takes effect within SESSION_MEMO_MS everywhere, immediately on this server.
 */
const SESSION_MEMO_MS = 30_000;
const sessionMemo = new Map<string, { admin: Admin; until: number }>();
export function forgetSessions() {
  sessionMemo.clear();
}

/**
 * Resolves the signed-in admin from the session cookie, or null. Sessions expire after
 * SESSION_DAYS, or after IDLE_HOURS without activity, and can be revoked from Settings.
 * Cached per request so layouts and actions share one lookup.
 */
export const currentAdmin = cache(async (): Promise<Admin | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length < 32) return null;
  const hash = sha256(token);
  const memo = sessionMemo.get(hash);
  if (memo && memo.until > Date.now()) return memo.admin;
  const { data } = await db()
    .from("admin_sessions")
    .select("id, expires_at, last_seen_at, revoked_at, admin:admin_users!inner(id, email, name, role, active)")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!data || data.revoked_at) {
    sessionMemo.delete(hash);
    return null;
  }
  const admin = data.admin as unknown as { id: string; email: string; name: string | null; role: Admin["role"]; active: boolean };
  const now = Date.now();
  if (!admin.active || new Date(data.expires_at).getTime() < now) return null;
  if (now - new Date(data.last_seen_at).getTime() > IDLE_HOURS * 3_600_000) return null;
  if (now - new Date(data.last_seen_at).getTime() > 5 * 60_000) {
    // Activity stamp is not needed for this response, so it is not awaited.
    void db().from("admin_sessions").update({ last_seen_at: new Date().toISOString() }).eq("id", data.id).then(() => undefined);
  }
  const result: Admin = { id: admin.id, email: admin.email, name: admin.name, role: admin.role, sessionId: data.id };
  if (sessionMemo.size > 500) sessionMemo.clear();
  sessionMemo.set(hash, { admin: result, until: now + SESSION_MEMO_MS });
  return result;
});

/** Use at the top of every admin page, server action and admin route handler. */
export async function requireAdmin(role?: "owner"): Promise<Admin> {
  const admin = await currentAdmin();
  if (!admin) redirect("/sc-control/login");
  if (role === "owner" && admin.role !== "owner") throw new Error("Only the site owner can do this.");
  return admin;
}

/** For route handlers: returns null instead of redirecting so the handler can send 401. */
export async function adminOrNull(): Promise<Admin | null> {
  return currentAdmin();
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    sessionMemo.delete(sha256(token));
    await db().from("admin_sessions").update({ revoked_at: new Date().toISOString() }).eq("token_hash", sha256(token));
  }
  // Expire the cookie right away (same name, path and flags as when it was set).
  jar.set(SESSION_COOKIE, "", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 0, expires: new Date(0) });
}

export async function audit(adminId: string | null, action: string, entity?: string, entityId?: string, details?: unknown) {
  await db().from("audit_log").insert({ admin_id: adminId, action, entity, entity_id: entityId, details: details ?? null });
}

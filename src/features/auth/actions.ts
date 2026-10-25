"use server";

import { redirect } from "next/navigation";
import { requestCode, verifyCode, type RequestCodeResult } from "@/lib/auth/otp";
import { audit, createSession, destroySession, requireAdmin } from "@/lib/auth/session";

export async function requestCodeAction(email: string): Promise<RequestCodeResult> {
  return requestCode(email);
}

export async function verifyCodeAction(email: string, code: string): Promise<{ ok: false; error: string; reason: string } | never> {
  const result = await verifyCode(email, code);
  if (!result.ok) return result;
  await createSession(result.adminId);
  await audit(result.adminId, "auth.sign_in");
  redirect("/sc-control");
}

export async function signOutAction(): Promise<never> {
  const admin = await requireAdmin().catch(() => null);
  await destroySession();
  if (admin) await audit(admin.id, "auth.sign_out");
  redirect("/sc-control/login");
}

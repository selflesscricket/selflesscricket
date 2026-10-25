import "server-only";
import { z } from "zod";
import { FREE_RESENDS } from "@/lib/auth/limits";
import { EmailNotConfiguredError, otpEmail, sendEmail } from "@/lib/email";
import { hmac, ipHash, rateLimit, randomOtp, safeEqualHex } from "@/lib/security";
import { db } from "@/lib/supabase/server";

export const OTP_TTL_MINUTES = 10;
export const OTP_MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;

export const emailSchema = z.string().trim().toLowerCase().email().max(254);
export const codeSchema = z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code.");

const codeHash = (email: string, code: string) => hmac(`${email}:${code}`, "otp");

export type RequestCodeResult =
  | { ok: true; cooldown: number }
  | { ok: false; error: string; cooldown?: number };

/**
 * Sends a code if — and only if — the email is an active admin. The response is identical for
 * unknown emails so the form cannot be used to discover who the administrators are.
 */
export async function requestCode(rawEmail: string): Promise<RequestCodeResult> {
  const parsed = emailSchema.safeParse(rawEmail);
  if (!parsed.success) return { ok: false, error: "Enter a valid email address." };
  const email = parsed.data;
  const ip = await ipHash();

  const [perEmailBurst, perEmail, perIp] = await Promise.all([
    rateLimit(`otp-send-burst:${hmac(email, "rl")}`, FREE_RESENDS, RESEND_COOLDOWN_SECONDS),
    rateLimit(`otp-send:${hmac(email, "rl")}`, 8, 60 * 60),
    rateLimit(`otp-send-ip:${ip}`, 10, 60 * 60),
  ]);
  if (!perEmailBurst) {
    return { ok: false, error: "Please wait a minute before requesting another code.", cooldown: RESEND_COOLDOWN_SECONDS };
  }
  if (!perEmail || !perIp) return { ok: false, error: "Too many code requests. Try again in an hour." };

  const { data: admin } = await db().from("admin_users").select("id").eq("email", email).eq("active", true).maybeSingle();
  if (!admin) return { ok: true, cooldown: RESEND_COOLDOWN_SECONDS };

  const code = randomOtp();
  // Invalidate any earlier unused codes, so only the newest email works.
  await db().from("admin_otps").update({ consumed_at: new Date().toISOString() }).eq("email", email).is("consumed_at", null);
  const { data: row, error } = await db()
    .from("admin_otps")
    .insert({
      email,
      code_hash: codeHash(email, code),
      expires_at: new Date(Date.now() + OTP_TTL_MINUTES * 60_000).toISOString(),
    })
    .select("id")
    .single();
  if (error || !row) return { ok: false, error: "Could not create a sign-in code. Try again." };

  try {
    const mail = otpEmail(code, OTP_TTL_MINUTES);
    await sendEmail({ to: email, ...mail });
  } catch (err) {
    await db().from("admin_otps").update({ consumed_at: new Date().toISOString() }).eq("id", row.id);
    if (err instanceof EmailNotConfiguredError) {
      return { ok: false, error: "Email delivery is not configured yet. Ask the site developer to set up Resend." };
    }
    const message = err instanceof Error ? err.message : "unknown error";
    console.error("OTP email failed", message);
    // Resend's test sender only delivers to the Resend account's own address until a domain is verified.
    // Only reachable for active admins (unknown emails return earlier), so this reveals nothing to strangers.
    if (/only send testing emails|verify a domain/i.test(message)) {
      return { ok: false, error: "Sign-in emails can't reach this address yet: the site's email domain still needs to be verified in Resend. Ask the site owner." };
    }
    return { ok: false, error: "We could not send the email. Try again shortly." };
  }
  return { ok: true, cooldown: RESEND_COOLDOWN_SECONDS };
}

export type VerifyResult = { ok: true; adminId: string } | { ok: false; error: string; reason: "invalid" | "expired" | "locked" | "limited" };

export async function verifyCode(rawEmail: string, rawCode: string): Promise<VerifyResult> {
  const email = emailSchema.safeParse(rawEmail);
  const code = codeSchema.safeParse(rawCode);
  if (!email.success || !code.success) return { ok: false, error: "Enter the 6-digit code.", reason: "invalid" };

  const ip = await ipHash();
  const [perIp, perEmail] = await Promise.all([
    rateLimit(`otp-verify-ip:${ip}`, 20, 15 * 60),
    rateLimit(`otp-verify:${hmac(email.data, "rl")}`, 10, 15 * 60),
  ]);
  if (!perIp || !perEmail) return { ok: false, error: "Too many attempts. Wait 15 minutes and request a new code.", reason: "limited" };

  const { data: otp } = await db()
    .from("admin_otps")
    .select("id, code_hash, expires_at, attempts")
    .eq("email", email.data)
    .is("consumed_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!otp) return { ok: false, error: "That code is not valid. Request a new one.", reason: "invalid" };
  if (new Date(otp.expires_at).getTime() < Date.now()) {
    return { ok: false, error: "That code has expired. Request a new one.", reason: "expired" };
  }
  if (otp.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, error: "Too many incorrect attempts. Request a new code.", reason: "locked" };
  }

  const { data: attempts } = await db().rpc("admin_otp_attempt", { p_id: otp.id });
  if (!safeEqualHex(otp.code_hash, codeHash(email.data, code.data))) {
    const left = OTP_MAX_ATTEMPTS - Number(attempts ?? OTP_MAX_ATTEMPTS);
    return left > 0
      ? { ok: false, error: `Incorrect code. ${left} attempt${left === 1 ? "" : "s"} left.`, reason: "invalid" }
      : { ok: false, error: "Too many incorrect attempts. Request a new code.", reason: "locked" };
  }

  // Conditional update makes the code single-use even under concurrent requests.
  const { data: consumed } = await db()
    .from("admin_otps")
    .update({ consumed_at: new Date().toISOString() })
    .eq("id", otp.id)
    .is("consumed_at", null)
    .select("id")
    .maybeSingle();
  if (!consumed) return { ok: false, error: "That code was already used. Request a new one.", reason: "invalid" };

  const { data: admin } = await db()
    .from("admin_users")
    .select("id")
    .eq("email", email.data)
    .eq("active", true)
    .maybeSingle();
  if (!admin) return { ok: false, error: "This email is not authorized.", reason: "invalid" };
  return { ok: true, adminId: admin.id };
}

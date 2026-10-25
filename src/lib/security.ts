import "server-only";
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { env } from "@/lib/env";
import { db } from "@/lib/supabase/server";

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Keyed hash; used for OTP codes, IPs and visitor ids so raw values are never stored. */
export function hmac(value: string, purpose: string): string {
  return createHmac("sha256", env().AUTH_SECRET).update(`${purpose}:${value}`).digest("hex");
}

export function safeEqualHex(a: string, b: string): boolean {
  const ba = Buffer.from(a, "hex");
  const bb = Buffer.from(b, "hex");
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

/** Constant-time comparison for secrets such as the cron bearer token. */
export function safeEqualText(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb) && a.length === b.length;
}

export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

/** Six-digit numeric code from a CSPRNG (uniform, leading zeros preserved). */
export function randomOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

/**
 * The visitor's IP, for rate limiting. Only headers set by the hosting proxy are trusted: Vercel overwrites
 * x-real-ip / x-forwarded-for with the real client address. cf-connecting-ip is honoured only when the site
 * really sits behind Cloudflare (TRUST_CLOUDFLARE=1); otherwise any client could send it to dodge limits.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  // Host-specific headers are trusted only when that host is in front of the site (they are spoofable elsewhere).
  const cf = process.env.TRUST_CLOUDFLARE === "1" ? h.get("cf-connecting-ip") : null;
  const netlify = process.env.TRUST_NETLIFY === "1" ? h.get("x-nf-client-connection-ip") : null;
  const ip = (cf ?? netlify ?? h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0] ?? "").trim();
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : "unknown";
}

export async function ipHash(): Promise<string> {
  return hmac(await clientIp(), "ip");
}

/**
 * Same-origin check for route handlers that accept POST from the browser.
 * (Server Actions already get Next.js's built-in origin check.)
 */
export async function assertSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!origin || !host || new URL(origin).host !== host) {
    throw new HttpError(403, "Cross-site request blocked.");
  }
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Fixed-window limiter backed by Postgres (works across serverless instances). */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db().rpc("rate_limit_hit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    // Fail closed for abuse-prone endpoints rather than letting floods through.
    console.error("rate limit check failed", error.message);
    return false;
  }
  return data === true;
}

export const VISITOR_COOKIE = "sc_vid";

/**
 * Anonymous, random per-browser id for guest likes/comments/views. Contains no personal data;
 * only its HMAC is stored. Pages never set it (so they stay cacheable at the CDN edge); the engagement
 * API routes create it on first use with ensureVisitor().
 */
export async function visitorHash(): Promise<string | null> {
  const id = (await cookies()).get(VISITOR_COOKIE)?.value;
  if (!id || !/^[A-Za-z0-9_-]{16,64}$/.test(id)) return null;
  return hmac(id, "visitor");
}

/** Like visitorHash(), but creates the visitor cookie when the browser doesn't have one yet (route handlers only). */
export async function ensureVisitor(): Promise<string> {
  const existing = await visitorHash();
  if (existing) return existing;
  const id = randomBytes(16).toString("hex");
  const h = await headers();
  (await cookies()).set(VISITOR_COOKIE, id, {
    httpOnly: true,
    // Only over HTTPS: a Secure cookie would be dropped when testing on http://<LAN IP>.
    secure: h.get("x-forwarded-proto") === "https",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  return hmac(id, "visitor");
}

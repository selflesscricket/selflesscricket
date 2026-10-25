import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import { db } from "@/lib/supabase/server";

/**
 * Small encrypted store for API keys an admin enters in the panel (e.g. the X bearer token).
 * Values are sealed with AES-256-GCM before they reach the database; the key never leaves the server.
 * It comes from ENCRYPTION_KEY when set, otherwise it is derived from AUTH_SECRET with HKDF
 * (a separate, purpose-bound key, so session signing and secret storage never share key material).
 * Rows live in site_settings under "secret:<name>" and are excluded from the normal settings reads.
 */

export type SecretName = "x_bearer_token";
const PREFIX = "secret:";

function key(): Buffer {
  const material = process.env.ENCRYPTION_KEY || process.env.AUTH_SECRET;
  if (!material || material.length < 32) throw new Error("ENCRYPTION_KEY or AUTH_SECRET (32+ characters) is required to store secrets.");
  return Buffer.from(hkdfSync("sha256", material, "selfless-cricket", "secret-store:v1", 32));
}

export function seal(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function unseal(sealed: string): string {
  const [v, iv, tag, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !ct) throw new Error("Unrecognised secret format.");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ct, "base64url")), decipher.final()]).toString("utf8");
}

type Row = { sealed: string; last4: string; savedAt: string; savedBy: string | null };
const memo = new Map<SecretName, { value: string | null; at: number }>();

/** Decrypted value, or null when none is saved. Cached in memory for a minute. */
export async function getSecret(name: SecretName): Promise<string | null> {
  const hit = memo.get(name);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  const { data } = await db().from("site_settings").select("value").eq("key", PREFIX + name).maybeSingle();
  let value: string | null = null;
  try {
    value = data ? unseal((data.value as Row).sealed) : null;
  } catch (err) {
    console.error(`secret ${name} could not be decrypted`, err instanceof Error ? err.message : err);
  }
  memo.set(name, { value, at: Date.now() });
  return value;
}

/** Safe-to-show details only: never the value itself. */
export async function secretInfo(name: SecretName): Promise<{ last4: string; savedAt: string } | null> {
  const { data } = await db().from("site_settings").select("value").eq("key", PREFIX + name).maybeSingle();
  if (!data) return null;
  const row = data.value as Row;
  return { last4: row.last4, savedAt: row.savedAt };
}

export async function setSecret(name: SecretName, value: string, adminId: string | null) {
  const row: Row = { sealed: seal(value), last4: value.slice(-4), savedAt: new Date().toISOString(), savedBy: adminId };
  const { error } = await db().from("site_settings").upsert({ key: PREFIX + name, value: row }, { onConflict: "key" });
  if (error) throw new Error(error.message);
  memo.delete(name);
}

export async function deleteSecret(name: SecretName) {
  await db().from("site_settings").delete().eq("key", PREFIX + name);
  memo.delete(name);
}

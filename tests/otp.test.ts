import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./fake-db";

const fake = { db: new FakeDb() };
const sent: { to: string; text: string }[] = [];
let allowRateLimit = true;

vi.mock("@/lib/supabase/server", () => ({ db: () => fake.db }));
vi.mock("next/headers", () => ({
  headers: async () => new Map([["x-forwarded-for", "203.0.113.9"]]),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/lib/email", () => ({
  EmailNotConfiguredError: class extends Error {},
  otpEmail: (code: string) => ({ subject: "code", text: `code ${code}`, html: code }),
  sendEmail: async (m: { to: string; text: string }) => void sent.push(m),
}));

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123";
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key-for-tests-only";

const { requestCode, verifyCode, OTP_MAX_ATTEMPTS } = await import("@/lib/auth/otp");

const codeFromEmail = () => sent.at(-1)!.text.match(/\d{6}/)![0];

beforeEach(() => {
  fake.db = new FakeDb();
  fake.db.rpcs.rate_limit_hit = () => allowRateLimit;
  fake.db.rpcs.admin_otp_attempt = ({ p_id }) => {
    const row = fake.db.tables.admin_otps.find((r) => r.id === p_id)!;
    row.attempts = Number(row.attempts) + 1;
    return row.attempts;
  };
  fake.db.tables.admin_users = [{ id: "admin-1", email: "editor@selflesscricket.com", active: true, role: "owner" }];
  sent.length = 0;
  allowRateLimit = true;
});

describe("admin email OTP", () => {
  it("does not send a code to an email that is not on the allowlist, but answers the same way", async () => {
    const r = await requestCode("stranger@example.com");
    expect(r.ok).toBe(true);
    expect(sent).toHaveLength(0);
    expect(fake.db.tables.admin_otps ?? []).toHaveLength(0);
  });

  it("does not send to a deactivated admin", async () => {
    fake.db.tables.admin_users[0].active = false;
    await requestCode("editor@selflesscricket.com");
    expect(sent).toHaveLength(0);
  });

  it("emails a 6-digit code and stores only its hash", async () => {
    const r = await requestCode("  Editor@SelflessCricket.com ");
    expect(r.ok).toBe(true);
    expect(sent).toHaveLength(1);
    const code = codeFromEmail();
    const row = fake.db.tables.admin_otps[0];
    expect(row.code_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(row)).not.toContain(code);
  });

  it("signs in with the right code exactly once", async () => {
    await requestCode("editor@selflesscricket.com");
    const code = codeFromEmail();
    const ok = await verifyCode("editor@selflesscricket.com", code);
    expect(ok).toEqual({ ok: true, adminId: "admin-1" });
    const again = await verifyCode("editor@selflesscricket.com", code);
    expect(again.ok).toBe(false);
  });

  it("rejects a wrong code and locks after the maximum attempts", async () => {
    await requestCode("editor@selflesscricket.com");
    const code = codeFromEmail();
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 1; i < OTP_MAX_ATTEMPTS; i++) {
      const r = await verifyCode("editor@selflesscricket.com", wrong);
      expect(r).toMatchObject({ ok: false, reason: "invalid" });
    }
    const last = await verifyCode("editor@selflesscricket.com", wrong);
    expect(last).toMatchObject({ ok: false, reason: "locked" });
    // Even the right code no longer works once locked.
    expect(await verifyCode("editor@selflesscricket.com", code)).toMatchObject({ ok: false, reason: "locked" });
  });

  it("rejects an expired code", async () => {
    await requestCode("editor@selflesscricket.com");
    fake.db.tables.admin_otps[0].expires_at = new Date(Date.now() - 1000).toISOString();
    expect(await verifyCode("editor@selflesscricket.com", codeFromEmail())).toMatchObject({ ok: false, reason: "expired" });
  });

  it("invalidates the previous code when a new one is requested", async () => {
    await requestCode("editor@selflesscricket.com");
    const first = codeFromEmail();
    fake.db.tables.admin_otps[0].created_at = new Date(Date.now() - 120_000).toISOString();
    await requestCode("editor@selflesscricket.com");
    const second = codeFromEmail();
    if (first !== second) expect((await verifyCode("editor@selflesscricket.com", first)).ok).toBe(false);
    expect((await verifyCode("editor@selflesscricket.com", second)).ok).toBe(true);
  });

  it("refuses when rate limited", async () => {
    allowRateLimit = false;
    expect((await requestCode("editor@selflesscricket.com")).ok).toBe(false);
    expect(await verifyCode("editor@selflesscricket.com", "123456")).toMatchObject({ ok: false, reason: "limited" });
    expect(sent).toHaveLength(0);
  });

  it("rejects malformed input before touching the database", async () => {
    expect((await requestCode("not-an-email")).ok).toBe(false);
    expect(await verifyCode("editor@selflesscricket.com", "12ab56")).toMatchObject({ ok: false });
  });
});

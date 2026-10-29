import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./fake-db";

/**
 * Security regression tests. Everything external is faked: an in-memory database, stubbed request
 * headers/cookies, and no network calls.
 */
const fake = { db: new FakeDb() };
const jar = new Map<string, string>();
const cookieOpts = new Map<string, Record<string, unknown>>();
const reqHeaders = new Map<string, string>();
let adminAllowed = true;
let actingAdmin = { id: "a1", role: "editor", email: "editor@example.com" };

vi.mock("@/lib/supabase/server", () => ({ db: () => fake.db }));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: (k: string) => reqHeaders.get(k.toLowerCase()) ?? null }),
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k)! } : undefined),
    set: (k: string, v: string, o?: Record<string, unknown>) => {
      jar.set(k, v);
      cookieOpts.set(k, o ?? {});
    },
    delete: (k: string) => void jar.delete(k),
  }),
}));

process.env.AUTH_SECRET = "test-secret-test-secret-test-secret-123";
process.env.SUPABASE_URL = "https://example.supabase.co";
process.env.SUPABASE_SERVICE_ROLE_KEY = "service-role-key-for-tests-only";

beforeEach(() => {
  fake.db = new FakeDb();
  fake.db.rpcs.rate_limit_hit = () => true;
  jar.clear();
  cookieOpts.clear();
  reqHeaders.clear();
  adminAllowed = true;
  actingAdmin = { id: "a1", role: "editor", email: "editor@example.com" };
  delete process.env.TRUST_CLOUDFLARE;
  delete process.env.TRUST_NETLIFY;
});

describe("admin sessions", async () => {
  const session = await import("@/lib/auth/session");
  const { sha256 } = await import("@/lib/security");
  const hour = 3_600_000;
  const seed = (over: Record<string, unknown> = {}) => {
    const token = "t".repeat(43);
    fake.db.tables.admin_sessions = [
      {
        id: "s1",
        token_hash: sha256(token),
        expires_at: new Date(Date.now() + 24 * hour).toISOString(),
        last_seen_at: new Date().toISOString(),
        revoked_at: null,
        admin: { id: "a1", email: "a@b.c", name: null, role: "owner", active: true },
        ...over,
      },
    ];
    jar.set(session.SESSION_COOKIE, token);
    session.forgetSessions();
  };

  it("rejects a missing or malformed cookie", async () => {
    expect(await session.adminOrNull()).toBeNull();
    jar.set(session.SESSION_COOKIE, "short");
    expect(await session.adminOrNull()).toBeNull();
  });

  it("rejects expired, revoked, idle and deactivated sessions", async () => {
    for (const over of [
      { expires_at: new Date(Date.now() - 1000).toISOString() },
      { revoked_at: new Date().toISOString() },
      { last_seen_at: new Date(Date.now() - 25 * hour).toISOString() },
      { admin: { id: "a1", email: "a@b.c", name: null, role: "owner", active: false } },
    ]) {
      seed(over);
      expect(await session.adminOrNull()).toBeNull();
    }
  });

  it("logout revokes the session and clears the cookie", async () => {
    seed();
    await session.destroySession();
    expect(fake.db.tables.admin_sessions[0].revoked_at).toBeTruthy();
    expect(jar.get(session.SESSION_COOKIE) ?? "").toBe("");
    // The revoked token no longer signs anyone in, even if the browser kept it.
    jar.set(session.SESSION_COOKIE, "t".repeat(43));
    session.forgetSessions();
    expect(await session.adminOrNull()).toBeNull();
  });

  it("a new sign-in ends the session this browser already had (no fixation)", async () => {
    seed();
    fake.db.tables.admin_users = [{ id: "a1" }];
    await session.createSession("a1");
    expect(fake.db.tables.admin_sessions[0].revoked_at).toBeTruthy();
    const newToken = jar.get(session.SESSION_COOKIE)!;
    expect(newToken).not.toBe("t".repeat(43));
    // Only a hash of the token is stored, never the token itself.
    expect(JSON.stringify(fake.db.tables.admin_sessions)).not.toContain(newToken);
  });
});

describe("panel address and session cookie", async () => {
  const { middleware } = await import("@/middleware");
  const session = await import("@/lib/auth/session");
  const { NextRequest } = await import("next/server");
  const req = (path: string, cookie = "") => new NextRequest(`http://localhost:3000${path}`, { headers: { cookie } });

  it("the old /admin address is a plain 404", async () => {
    for (const path of ["/admin", "/admin/login", "/admin/articles"]) {
      const res = middleware(req(path));
      expect(res.status).toBe(404);
      expect(res.headers.get("x-middleware-rewrite")).toContain("/page-not-found");
    }
  });

  it("panel pages without a session go to the panel login; responses are never cached", async () => {
    const dash = middleware(req("/sc-control/articles"));
    expect(dash.headers.get("location")).toBe("http://localhost:3000/sc-control/login");
    const login = middleware(req("/sc-control/login"));
    expect(login.status).toBe(200);
    expect(login.headers.get("cache-control")).toBe("private, no-store");
    expect(login.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("the session cookie lasts 3 days and is HttpOnly", async () => {
    fake.db.tables.admin_users = [{ id: "a1" }];
    await session.createSession("a1");
    const c = cookieOpts.get(session.SESSION_COOKIE)!;
    const days = ((c.expires as Date).getTime() - Date.now()) / 86_400_000;
    expect(days).toBeGreaterThan(2.99);
    expect(days).toBeLessThan(3.01);
    expect(c.httpOnly).toBe(true);
    expect(c.sameSite).toBe("lax");
    expect(new Date(fake.db.tables.admin_sessions.at(-1)!.expires_at as string).getTime()).toBeLessThan(Date.now() + 3.01 * 86_400_000);
  });
});

describe("SSRF: remote media allowlist", async () => {
  const { assertRemoteImageUrl, assertRemoteVideoUrl } = await import("@/lib/remote-media");
  it("allows only X's media CDNs over https", () => {
    expect(assertRemoteImageUrl("https://pbs.twimg.com/media/a.jpg?name=large")).toContain("pbs.twimg.com");
    expect(assertRemoteVideoUrl("https://video.twimg.com/ext_tw_video/1/pu/vid/a.mp4")).toContain("video.twimg.com");
  });
  it("blocks localhost, private and metadata addresses, other hosts and tricks", () => {
    for (const bad of [
      "http://pbs.twimg.com/a.jpg",
      "https://localhost/a.jpg",
      "https://127.0.0.1/a.jpg",
      "https://169.254.169.254/latest/meta-data/",
      "https://10.0.0.5/a.jpg",
      "https://pbs.twimg.com.evil.com/a.jpg",
      "https://evil.com/pbs.twimg.com/a.jpg",
      "https://user:pass@pbs.twimg.com/a.jpg",
      "https://pbs.twimg.com:8080/a.jpg",
      "file:///etc/passwd",
      "javascript:alert(1)",
      "not a url",
    ]) {
      expect(() => assertRemoteImageUrl(bad)).toThrow();
    }
    expect(() => assertRemoteVideoUrl("https://pbs.twimg.com/a.mp4")).toThrow();
  });
});

describe("request handling", async () => {
  const { clientIp, safeEqualText } = await import("@/lib/security");
  const { jsonPost, MAX_JSON_BYTES } = await import("@/lib/api");
  const { z } = await import("zod");

  it("ignores a client-sent cf-connecting-ip unless Cloudflare is trusted", async () => {
    reqHeaders.set("cf-connecting-ip", "1.2.3.4");
    reqHeaders.set("x-real-ip", "9.9.9.9");
    expect(await clientIp()).toBe("9.9.9.9");
    process.env.TRUST_CLOUDFLARE = "1";
    expect(await clientIp()).toBe("1.2.3.4");
  });

  it("uses Netlify's client IP header only when Netlify is trusted", async () => {
    reqHeaders.set("x-nf-client-connection-ip", "203.0.113.9");
    reqHeaders.set("x-forwarded-for", "198.51.100.1");
    expect(await clientIp()).toBe("198.51.100.1");
    process.env.TRUST_NETLIFY = "1";
    expect(await clientIp()).toBe("203.0.113.9");
  });

  it("does not accept junk as an IP address", async () => {
    reqHeaders.set("x-forwarded-for", "<script>, 1.1.1.1");
    expect(await clientIp()).toBe("unknown");
  });

  it("compares secrets correctly", () => {
    expect(safeEqualText("Bearer abc", "Bearer abc")).toBe(true);
    expect(safeEqualText("Bearer abd", "Bearer abc")).toBe(false);
    expect(safeEqualText("", "Bearer abc")).toBe(false);
  });

  const handler = jsonPost(z.object({ n: z.number() }), async (input) => ({ got: input.n }));
  const post = (body: string, origin = "http://localhost:3000") => {
    reqHeaders.set("origin", origin);
    reqHeaders.set("host", "localhost:3000");
    return handler(new Request("http://localhost:3000/api/x", { method: "POST", body }));
  };

  it("blocks cross-site posts", async () => {
    expect((await post('{"n":1}', "https://evil.example")).status).toBe(403);
  });
  it("rejects oversized and malformed bodies, accepts valid ones", async () => {
    expect((await post(JSON.stringify({ n: 1, pad: "x".repeat(MAX_JSON_BYTES) }))).status).toBe(413);
    expect((await post("{not json")).status).toBe(400);
    expect((await post('{"n":"1; DROP TABLE articles"}')).status).toBe(400);
    expect(await (await post('{"n":1}')).json()).toEqual({ got: 1 });
  });
});

describe("rich text sanitizing (XSS)", async () => {
  const { sanitizeArticleHtml } = await import("@/lib/sanitize");
  it("strips script vectors", () => {
    const payloads = [
      "<script>alert(1)</script>",
      '<img src="https://x.com/a.png" onerror="alert(1)">',
      '<a href="javascript:alert(1)">x</a>',
      '<a href="data:text/html,<script>alert(1)</script>">x</a>',
      '<iframe src="https://evil.com"></iframe>',
      '<svg onload="alert(1)"></svg>',
      '<p style="background:url(javascript:alert(1))">x</p>',
      '<img src="http://evil.com/a.png">',
      '<div data-video="https://evil.com/a.mp4"></div>',
      '<div data-x-embed="javascript:alert(1)"></div>',
      "<object data=x></object><embed src=x>",
      '<form action="https://evil.com"><input name=a></form>',
    ];
    for (const p of payloads) {
      const out = sanitizeArticleHtml(p);
      expect(out).not.toMatch(/<script|onerror|onload|javascript:|<iframe|<svg|<object|<embed|<form|style=|evil\.com|data:text/i);
    }
  });
  it("keeps legitimate formatting, images, embeds and videos", () => {
    const ok =
      '<h2>Title</h2><p><strong>Bold</strong> <em>it</em> <a href="https://espncricinfo.com" rel="noopener noreferrer nofollow" target="_blank">link</a></p>' +
      '<ul><li>one</li></ul><blockquote><p>q</p></blockquote><img src="https://res.cloudinary.com/demo/image/upload/a.jpg" alt="a">' +
      '<div data-x-embed="https://x.com/user/status/12345678"></div>';
    expect(sanitizeArticleHtml(ok)).toBe(ok.replace('alt="a">', 'alt="a" />'));
  });
});

describe("authorization of server actions", async () => {
  vi.doMock("@/lib/auth/session", () => ({
    requireAdmin: async () => {
      if (!adminAllowed) throw new Error("NEXT_REDIRECT");
      return actingAdmin;
    },
    audit: async () => undefined,
    forgetSessions: () => undefined,
  }));
  vi.doMock("@/features/settings/queries", () => ({ getSettings: async () => ({ xImport: { storePosts: true, account: "" } }) }));
  vi.doMock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, unstable_cache: (fn: unknown) => fn }));

  it("X token status needs a signed-in admin (it reveals the token's last characters)", async () => {
    const { xTokenStatus } = await import("@/features/x-import/actions");
    adminAllowed = false;
    await expect(xTokenStatus()).rejects.toThrow();
  }, 60_000);

  it("anonymous callers cannot run admin mutations", async () => {
    adminAllowed = false;
    const { saveRedirectAction } = await import("@/features/redirects/actions");
    const { saveSettingAction } = await import("@/features/settings/actions");
    await expect(saveRedirectAction({ from_path: "/a", to_path: "/b" })).rejects.toThrow();
    await expect(saveSettingAction("appearance", { primary: "#000000" })).rejects.toThrow();
    expect(fake.db.tables.redirects ?? []).toHaveLength(0);
  }, 60_000);

  it("redirects cannot point to another site via // or a non-http scheme", async () => {
    const { saveRedirectAction } = await import("@/features/redirects/actions");
    for (const to_path of ["//evil.com", "/\\evil.com", "javascript:alert(1)", "data:text/html,x"]) {
      expect((await saveRedirectAction({ from_path: "/old", to_path })).ok).toBe(false);
    }
    expect((await saveRedirectAction({ from_path: "//evil.com", to_path: "/new" })).ok).toBe(false);
    expect((await saveRedirectAction({ from_path: "/sc-control/login", to_path: "/new" })).ok).toBe(false);
    expect((await saveRedirectAction({ from_path: "/old-story", to_path: "https://example.com/new" })).ok).toBe(true);
  });

  it("nobody can remove, demote or sign out the super owner", async () => {
    const { setAdminActiveAction, addAdminAction, revokeSessionAction } = await import("@/features/admins/actions");
    const { SUPER_OWNER_EMAIL } = await import("@/lib/auth/super-owner");
    const superId = "00000000-0000-4000-8000-000000000001";
    const sessionId = "00000000-0000-4000-8000-000000000002";
    fake.db.tables.admin_users = [{ id: superId, email: SUPER_OWNER_EMAIL, role: "owner", active: true }];
    fake.db.tables.admin_sessions = [{ id: sessionId, admin_id: superId, revoked_at: null, admin: { email: SUPER_OWNER_EMAIL } }];
    actingAdmin = { id: "a1", role: "owner", email: "other-owner@example.com" };
    expect((await setAdminActiveAction(superId, false)).ok).toBe(false);
    expect((await addAdminAction({ email: SUPER_OWNER_EMAIL.toUpperCase(), role: "editor" })).ok).toBe(false);
    expect((await revokeSessionAction(sessionId)).ok).toBe(false);
    expect(fake.db.tables.admin_users[0]).toMatchObject({ active: true, role: "owner" });
    expect(fake.db.tables.admin_sessions[0].revoked_at).toBeNull();
  });
});

describe("visitors only see their own data", async () => {
  const { GET } = await import("@/app/api/engagement/like/route");
  const { hmac } = await import("@/lib/security");
  const article = "00000000-0000-4000-8000-0000000000aa";

  it("the liked state belongs to the browser that liked, and is never cached", async () => {
    fake.db.tables.articles = [{ id: article, like_count: 1 }];
    fake.db.tables.article_likes = [{ article_id: article, visitor_hash: hmac("visitor-one-0000000000", "visitor") }];
    const ask = async (vid: string) => {
      jar.set("sc_vid", vid);
      return GET(new Request(`http://localhost/api/engagement/like?articleId=${article}`));
    };
    const one = await ask("visitor-one-0000000000");
    expect(await one.json()).toMatchObject({ liked: true, count: 1 });
    expect(one.headers.get("cache-control")).toBe("private, no-store");
    expect(await (await ask("visitor-two-0000000000")).json()).toMatchObject({ liked: false, count: 1 });
  });
});

describe("anonymous visitor id", async () => {
  const { ensureVisitor, visitorHash } = await import("@/lib/security");
  const { config } = await import("@/middleware");

  it("is created on first like/view/comment and then reused", async () => {
    expect(await visitorHash()).toBeNull();
    const first = await ensureVisitor();
    expect(jar.get("sc_vid")).toMatch(/^[0-9a-f]{32}$/);
    expect(cookieOpts.get("sc_vid")).toMatchObject({ httpOnly: true, sameSite: "lax", path: "/" });
    expect(await ensureVisitor()).toBe(first);
    expect(await visitorHash()).toBe(first);
  });

  it("public pages skip middleware, so the CDN can cache them", () => {
    expect(config.matcher).toEqual(["/admin", "/admin/:path*", "/sc-control", "/sc-control/:path*"]);
  });
});

describe("query-based API answers are never shared-cached", async () => {
  it("search and load-more send private, no-store (CDNs may ignore the query string)", async () => {
    const fs = await import("node:fs");
    for (const f of ["src/app/api/search/route.ts", "src/app/api/articles/route.ts"]) {
      const src = fs.readFileSync(f, "utf8");
      expect(src).toContain('"cache-control": "private, no-store"');
      expect(src).not.toMatch(/s-maxage|"public/);
    }
  });
});

describe("sign-in code resend wait", async () => {
  const { requestCode } = await import("@/lib/auth/otp");

  it("three codes can be requested back to back; the wait starts after that", async () => {
    const counts: Record<string, number> = {};
    fake.db.rpcs.rate_limit_hit = (a) => (counts[a.p_key as string] = (counts[a.p_key as string] ?? 0) + 1) <= (a.p_limit as number);
    for (let i = 0; i < 3; i++) expect((await requestCode("nobody@example.com")).ok).toBe(true);
    const fourth = await requestCode("nobody@example.com");
    expect(fourth).toMatchObject({ ok: false, cooldown: 60 });
  });
});

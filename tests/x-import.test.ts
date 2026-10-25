import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ db: () => ({}) }));
vi.mock("@/lib/secrets", () => ({ getSecret: async () => null }));
process.env.X_BEARER_TOKEN = "test-token";

const { getUserPosts, getPost, parseAccountUrl, parsePostUrl, heroCandidate, XError } = await import("@/lib/x");
const { headlineFrom } = await import("@/features/x-import/service");

afterEach(() => vi.unstubAllGlobals());

function mockFetch(handler: (url: string) => { status?: number; body: unknown; headers?: Record<string, string> }) {
  vi.stubGlobal("fetch", async (url: string) => {
    const r = handler(url);
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200, headers: r.headers });
  });
}

describe("X URL parsing", () => {
  it("accepts account URLs and handles", () => {
    expect(parseAccountUrl("https://x.com/selflesscricket")).toBe("selflesscricket");
    expect(parseAccountUrl("https://twitter.com/SelflessCricket/")).toBe("SelflessCricket");
    expect(parseAccountUrl("@selflesscricket")).toBe("selflesscricket");
    expect(parseAccountUrl("https://x.com/home")).toBeNull();
    expect(parseAccountUrl("https://evil.com/selflesscricket")).toBeNull();
  });
  it("accepts post URLs", () => {
    expect(parsePostUrl("https://x.com/SelflessCricket/status/2081394425016504582?s=20")).toEqual({ handle: "SelflessCricket", id: "2081394425016504582" });
    expect(parsePostUrl("https://x.com/SelflessCricket")).toBeNull();
  });
});

describe("X API client", () => {
  it("returns posts with media and the pagination cursor", async () => {
    mockFetch((url) => {
      expect(url).toContain("/users/42/tweets");
      expect(url).toContain("pagination_token=abc");
      return {
        body: {
          data: [{ id: "1", text: "short", note_tweet: { text: "full long text" }, created_at: "2026-08-01T10:00:00Z", attachments: { media_keys: ["m1"] } }],
          includes: { media: [{ media_key: "m1", type: "photo", url: "https://pbs.twimg.com/media/a.jpg" }] },
          meta: { next_token: "def" },
        },
      };
    });
    const page = await getUserPosts("42", "selflesscricket", "abc");
    expect(page.nextToken).toBe("def");
    expect(page.posts[0]).toMatchObject({ id: "1", text: "full long text", url: "https://x.com/selflesscricket/status/1" });
    expect(heroCandidate(page.posts[0].media)).toBe("https://pbs.twimg.com/media/a.jpg?name=large");
  });
  it("reports the end of the timeline honestly", async () => {
    mockFetch(() => ({ body: { meta: { result_count: 0 } } }));
    expect(await getUserPosts("42", "a")).toEqual({ posts: [], nextToken: null });
  });
  it("surfaces rate limits with the reset time", async () => {
    mockFetch(() => ({ status: 429, body: {}, headers: { "x-rate-limit-reset": String(Math.floor(Date.now() / 1000) + 900) } }));
    await expect(getUserPosts("42", "a")).rejects.toMatchObject({ kind: "rate_limited" });
  });
  it("distinguishes deleted and protected posts", async () => {
    mockFetch(() => ({ body: { errors: [{ type: "https://api.twitter.com/2/problems/resource-not-found" }] } }));
    await expect(getPost("9")).rejects.toMatchObject({ kind: "not_found" });
    mockFetch(() => ({ body: { errors: [{ type: "https://api.twitter.com/2/problems/not-authorized-for-resource" }] } }));
    await expect(getPost("9")).rejects.toMatchObject({ kind: "protected" });
    mockFetch(() => ({ status: 403, body: {} }));
    await expect(getPost("9")).rejects.toBeInstanceOf(XError);
  });
});

describe("headlines from posts", () => {
  it("uses the first sentence without links or trailing hashtags", () => {
    expect(headlineFrom("Rohit Sharma is back. More soon https://t.co/abc #INDvAUS #Cricket")).toBe("Rohit Sharma is back.");
    expect(headlineFrom("https://t.co/only")).toBe("Untitled story");
  });
});

describe("headline cleanup", () => {
  it("drops a leading list bullet", () => {
    expect(headlineFrom("- Kane Williamson retired")).toBe("Kane Williamson retired");
    expect(headlineFrom("• Orange Cap Holder")).toBe("Orange Cap Holder");
  });
});

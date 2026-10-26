import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./fake-db";

/**
 * The account import flow end to end, against a simulated X API (no credits needed):
 * first load → later check asks only for newer posts → publish posts with a photo and a video → retry a failure.
 */
const fake = { db: new FakeDb() };
const saved: Record<string, unknown>[] = [];
let failSave = false;

vi.mock("@/lib/supabase/server", () => ({ db: () => fake.db }));
vi.mock("@/lib/secrets", () => ({ getSecret: async () => "test-token" }));
let embedOnlyMode = false;
const imported: string[] = [];
vi.mock("@/features/settings/queries", () => ({ getSettings: async () => ({ xImport: { storePosts: !embedOnlyMode, account: "selflesscricket", defaultCategoryId: "" } }) }));
vi.mock("@/features/media/service", () => ({
  importRemoteImage: async (url: string, publicId: string, alt: string) => (imported.push(publicId), { id: `media-${publicId}`, url: `https://res.cloudinary.com/demo/image/upload/${publicId}.jpg`, alt, width: 1200, height: 800 }),
}));
vi.mock("@/lib/cloudinary", () => ({
  uploadVideoFromUrl: async (_url: string, id: string) => ({ secure_url: `https://res.cloudinary.com/demo/video/upload/v1/selfless-cricket/videos/${id}.mp4` }),
  videoUrls: (a: { secure_url: string }) => ({ src: a.secure_url, poster: a.secure_url.replace(".mp4", ".jpg") }),
}));
vi.mock("@/features/articles/service", () => ({
  saveArticle: async (_admin: unknown, input: Record<string, unknown>) => {
    if (failSave) return { ok: false, error: "Database busy" };
    saved.push(input);
    return { ok: true, id: `article-${saved.length}` };
  },
}));

const requests: string[] = [];
const tweet = (id: string, text: string, media: string[] = [], at = "2026-10-20T10:00:00.000Z") => ({ id, text, created_at: at, attachments: media.length ? { media_keys: media } : undefined });
let timeline: { data: unknown[]; includes?: unknown; meta?: unknown } = { data: [] };

function stubX() {
  vi.stubGlobal("fetch", async (url: string) => {
    requests.push(url);
    const body = url.includes("/users/by/username/") ? { data: { id: "42", username: "selflesscricket", name: "Selfless Cricket" } } : timeline;
    return new Response(JSON.stringify(body), { status: 200 });
  });
}

const { syncNewest, importPosts, listPosts } = await import("@/features/x-import/service");
const admin = { id: "admin-1", email: "a@b.c", role: "owner" } as never;

beforeEach(() => {
  fake.db = new FakeDb();
  fake.db.defaults.x_import_jobs = { pages_fetched: 0, fetched_count: 0, more_available: false, next_token: null };
  fake.db.defaults.x_posts = { import_status: "available", article_id: null, error: null };
  saved.length = 0;
  imported.length = 0;
  requests.length = 0;
  failSave = false;
  stubX();
});

describe("X account import", () => {
  it("loads posts, then only asks X for newer ones", async () => {
    timeline = { data: [tweet("200", "Older post"), tweet("300", "Newest post", [], "2026-10-21T10:00:00.000Z")], meta: { next_token: "older" } };
    const first = await syncNewest(admin, "selflesscricket");
    expect(first.newPosts).toBe(2);
    expect(first.moreOlder).toBe(true);
    expect(requests.at(-1)).not.toContain("since_id");

    timeline = { data: [tweet("400", "Brand new", [], "2026-10-22T10:00:00.000Z")] };
    const second = await syncNewest(admin, "selflesscricket", true);
    expect(second.newPosts).toBe(1);
    expect(requests.at(-1)).toContain("since_id=300");
    expect((await listPosts({ handle: "selflesscricket", status: "available", page: 1 })).total).toBe(3);
  });

  it("publishes a photo post (photo as cover, not repeated) and a video post (thumbnail cover + player)", async () => {
    timeline = {
      data: [tweet("500", "Kohli century today", ["p1"]), tweet("600", "Watch this yorker", ["v1"])],
      includes: {
        media: [
          { media_key: "p1", type: "photo", url: "https://pbs.twimg.com/media/photo.jpg" },
          { media_key: "v1", type: "video", preview_image_url: "https://pbs.twimg.com/thumb.jpg", variants: [{ content_type: "video/mp4", url: "https://video.twimg.com/low.mp4", bit_rate: 256000 }, { content_type: "video/mp4", url: "https://video.twimg.com/high.mp4", bit_rate: 2176000 }] },
        ],
      },
    };
    await syncNewest(admin, "selflesscricket");
    const results = await importPosts(admin, ["500", "600"], { publish: true, categoryId: "cat-1", mode: "article" });
    expect(results.map((r) => r.status)).toEqual(["imported", "imported"]);

    const photo = saved.find((a) => a.sourceXPostId === "500")!;
    expect(photo.heroMediaId).toBe("media-x/500-0");
    expect(photo.bodyHtml).not.toContain("<img");
    expect(photo.intent).toBe("publish");

    const video = saved.find((a) => a.sourceXPostId === "600")!;
    expect(video.heroMediaId).toBe("media-x/600-0-thumb");
    expect(video.bodyHtml).toContain('data-video="https://res.cloudinary.com/demo/video/upload/v1/selfless-cricket/videos/x-600-0.mp4"');

    expect((await listPosts({ handle: "selflesscricket", status: "imported", page: 1 })).total).toBe(2);
    expect((await listPosts({ handle: "selflesscricket", status: "available", page: 1 })).total).toBe(0);
  });

  it("handles a post with several photos and videos: first photo is the cover, the rest appear in order", async () => {
    timeline = {
      data: [tweet("800", "Matchday gallery", ["p1", "v1", "p2", "v2"])],
      includes: {
        media: [
          { media_key: "p1", type: "photo", url: "https://pbs.twimg.com/media/a.jpg" },
          { media_key: "v1", type: "video", preview_image_url: "https://pbs.twimg.com/t1.jpg", variants: [{ content_type: "video/mp4", url: "https://video.twimg.com/v1.mp4", bit_rate: 1 }] },
          { media_key: "p2", type: "photo", url: "https://pbs.twimg.com/media/b.jpg" },
          { media_key: "v2", type: "animated_gif", preview_image_url: "https://pbs.twimg.com/t2.jpg", variants: [{ content_type: "video/mp4", url: "https://video.twimg.com/v2.mp4", bit_rate: 0 }] },
        ],
      },
    };
    await syncNewest(admin, "selflesscricket");
    expect((await importPosts(admin, ["800"], { publish: true, categoryId: "cat-1", mode: "article" }))[0].status).toBe("imported");
    const a = saved.find((x) => x.sourceXPostId === "800")!;
    expect(a.heroMediaId).toBe("media-x/800-0");
    const body = String(a.bodyHtml);
    expect(body).not.toContain("800-0.jpg");
    const order = ["x-800-1.mp4", "800-2.jpg", "x-800-3.mp4"].map((k) => body.indexOf(k));
    expect(order.every((i) => i > 0)).toBe(true);
    expect([...order].sort((x, y) => x - y)).toEqual(order);
  });

  it("embed-only mode copies just the cover image; the story itself is the X embed", async () => {
    embedOnlyMode = true;
    imported.length = 0;
    timeline = { data: [tweet("900", "Embed me", ["p1"])], includes: { media: [{ media_key: "p1", type: "photo", url: "https://pbs.twimg.com/media/c.jpg" }] } };
    await syncNewest(admin, "selflesscricket");
    await importPosts(admin, ["900"], { publish: true, categoryId: "cat-1", mode: "article" });
    const a = saved.find((x) => x.sourceXPostId === "900")!;
    expect(a.heroMediaId).toBe("media-x/900-0");
    expect(a.bodyHtml).toBe('<div data-x-embed="https://x.com/selflesscricket/status/900"></div>');
    expect(imported).toEqual(["x/900-0"]);
    embedOnlyMode = false;
  });

  it("a cover chosen in the panel is used instead of the post's own image", async () => {
    embedOnlyMode = true;
    imported.length = 0;
    timeline = { data: [tweet("901", "Pick my cover", ["p2"])], includes: { media: [{ media_key: "p2", type: "photo", url: "https://pbs.twimg.com/media/d.jpg" }] } };
    await syncNewest(admin, "selflesscricket");
    const cover = "00000000-0000-4000-8000-0000000000cc";
    await importPosts(admin, ["901"], { publish: true, categoryId: "cat-1", coverMediaId: cover, mode: "article" });
    expect(saved.find((x) => x.sourceXPostId === "901")!.heroMediaId).toBe(cover);
    expect(imported).toEqual([]);
    embedOnlyMode = false;
  });

  it("keeps a failed post in the list so it can be retried", async () => {
    timeline = { data: [tweet("700", "Pant fifty")] };
    await syncNewest(admin, "selflesscricket");
    failSave = true;
    expect((await importPosts(admin, ["700"], { publish: true, categoryId: "cat-1", mode: "article" }))[0].status).toBe("failed");
    expect((await listPosts({ handle: "selflesscricket", status: "available", page: 1 })).items[0].error).toBe("Database busy");
    failSave = false;
    expect((await importPosts(admin, ["700"], { publish: true, categoryId: "cat-1", mode: "article" }))[0].status).toBe("imported");
  });
});

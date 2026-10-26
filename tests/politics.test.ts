import { beforeEach, describe, expect, it, vi } from "vitest";
import { FakeDb } from "./fake-db";

/** Cricket / Politics: type follows the category, mismatches are rejected server-side, and feeds stay separate. */
const fake = { db: new FakeDb() };
vi.mock("@/lib/supabase/server", () => ({
  db: () => fake.db,
  must: <T,>(r: { data: T | null; error: { message: string } | null }) => r.data as T,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, unstable_cache: (fn: unknown) => fn }));
vi.mock("@/lib/auth/session", () => ({ audit: async () => undefined }));

const CRICKET = "00000000-0000-4000-8000-00000000c001";
const POLITICS = "00000000-0000-4000-8000-00000000b001";
const admin = { id: "a1", email: "e@x.com", name: null, role: "owner" as const, sessionId: "s1" };

beforeEach(() => {
  fake.db = new FakeDb();
  fake.db.defaults.articles = { article_type: "cricket" };
  fake.db.tables.categories = [
    { id: CRICKET, name: "IPL", slug: "ipl", article_type: "cricket" },
    { id: POLITICS, name: "State Politics", slug: "state-politics", article_type: "politics" },
  ];
});

describe("article type on save", async () => {
  const { saveArticle } = await import("@/features/articles/service");
  const base = { title: "A proper headline", bodyHtml: "<p>Body text here.</p>", intent: "publish" as const };

  it("a Politics story in a Politics category is saved as Politics", async () => {
    const r = await saveArticle(admin, { ...base, articleType: "politics", primaryCategoryId: POLITICS });
    expect(r.ok).toBe(true);
    expect(fake.db.tables.articles[0]).toMatchObject({ article_type: "politics", primary_category_id: POLITICS, cricket_format: null });
  });

  it("rejects a Politics story in a Cricket category, and the reverse", async () => {
    const a = await saveArticle(admin, { ...base, articleType: "politics", primaryCategoryId: CRICKET });
    const b = await saveArticle(admin, { ...base, articleType: "cricket", primaryCategoryId: POLITICS });
    expect(a).toMatchObject({ ok: false });
    expect(b).toMatchObject({ ok: false });
    expect(fake.db.tables.articles ?? []).toHaveLength(0);
  });

  it("without an explicit type, it follows the category; existing stories default to Cricket", async () => {
    await saveArticle(admin, { ...base, primaryCategoryId: POLITICS }); // e.g. an older client or the duplicate action
    await saveArticle(admin, { ...base, title: "Another headline", primaryCategoryId: CRICKET, cricketFormat: "t20" });
    expect(fake.db.tables.articles.map((a) => a.article_type)).toEqual(["politics", "cricket"]);
    expect(fake.db.tables.articles[1].cricket_format).toBe("t20");
  });

  it("editing keeps the type; switching to Politics needs a Politics category", async () => {
    const first = await saveArticle(admin, { ...base, primaryCategoryId: CRICKET });
    if (!first.ok) throw new Error(first.error);
    const id = first.id;
    expect((await saveArticle(admin, { ...base, id, title: "Edited headline", primaryCategoryId: CRICKET })).ok).toBe(true);
    expect(fake.db.tables.articles[0].article_type).toBe("cricket");
    expect((await saveArticle(admin, { ...base, id, articleType: "politics", primaryCategoryId: CRICKET })).ok).toBe(false);
    expect((await saveArticle(admin, { ...base, id, articleType: "politics", primaryCategoryId: POLITICS })).ok).toBe(true);
    expect(fake.db.tables.articles[0]).toMatchObject({ article_type: "politics", primary_category_id: POLITICS });
  });

  it("drafts may have a type and no category yet", async () => {
    const r = await saveArticle(admin, { ...base, intent: "draft", articleType: "politics" });
    expect(r.ok).toBe(true);
    expect(fake.db.tables.articles[0].article_type).toBe("politics");
  });
});

describe("players typed in the editor", async () => {
  const { saveArticle } = await import("@/features/articles/service");

  it("are created once (matched by name), linked to the story, and returned to the editor", async () => {
    fake.db.tables.players = [{ id: "00000000-0000-4000-8000-0000000000a1", name: "Rohit Sharma", slug: "rohit-sharma" }];
    const r = await saveArticle(admin, {
      title: "A proper headline",
      bodyHtml: "<p>Body text here.</p>",
      intent: "draft",
      playerIds: [],
      newPlayerNames: ["rohit  sharma", "Abhishek Sharma"],
    });
    if (!r.ok) throw new Error(r.error);
    expect(fake.db.tables.players.map((p) => p.slug).sort()).toEqual(["abhishek-sharma", "rohit-sharma"]);
    expect(r.created?.players.map((p) => p.name).sort()).toEqual(["Abhishek Sharma", "Rohit Sharma"]);
    expect(fake.db.tables.article_players.map((l) => l.player_id).sort()).toEqual(r.created!.players.map((p) => p.id).sort());
  });

  it("teams and tournaments typed in the editor work the same way", async () => {
    fake.db.tables.teams = [{ id: "00000000-0000-4000-8000-0000000000b1", name: "India", slug: "india" }];
    fake.db.tables.tournaments = [];
    const r = await saveArticle(admin, {
      title: "Another proper headline",
      bodyHtml: "<p>Body text here.</p>",
      intent: "draft",
      newTeamNames: ["india", "Nepal"],
      newTournamentNames: ["Asia Cup 2027"],
    });
    if (!r.ok) throw new Error(r.error);
    expect(fake.db.tables.teams.map((t) => t.slug).sort()).toEqual(["india", "nepal"]);
    expect(fake.db.tables.tournaments.map((t) => t.slug)).toEqual(["asia-cup-2027"]);
    expect(fake.db.tables.article_teams).toHaveLength(2);
    expect(fake.db.tables.article_tournaments).toHaveLength(1);
  });
});

describe("feeds keep Cricket and Politics apart", async () => {
  const { listArticles, latestArticles } = await import("@/features/articles/queries");
  const past = new Date(Date.now() - 60_000).toISOString();
  const seed = () => {
    fake.db.tables.articles = [
      { id: "c1", slug: "c1", status: "published", published_at: past, article_type: "cricket" },
      { id: "p1", slug: "p1", status: "published", published_at: past, article_type: "politics" },
      { id: "p2", slug: "p2", status: "draft", published_at: null, article_type: "politics" },
    ];
  };

  it("main feeds show only Cricket; the Politics section only published Politics", async () => {
    seed();
    expect((await listArticles({ kind: "all" })).items.map((a) => a.id)).toEqual(["c1"]);
    expect((await latestArticles(10)).map((a) => a.id)).toEqual(["c1"]);
    expect((await listArticles({ kind: "politics" })).items.map((a) => a.id)).toEqual(["p1"]);
    expect((await latestArticles(10, [], "politics")).map((a) => a.id)).toEqual(["p1"]);
  });
});

describe("Import from X passes the chosen type", async () => {
  vi.doMock("@/features/settings/queries", () => ({ getSettings: async () => ({ xImport: { storePosts: false } }) }));

  it("a Politics import is saved as a Politics article in its category; a mismatch fails instead", async () => {
    const { importPosts } = await import("@/features/x-import/service");
    fake.db.tables.x_posts = [
      { id: "1234567890", url: "https://x.com/a/status/1234567890", text: "Big vote in parliament today", posted_at: null, media: [] },
      { id: "1234567891", url: "https://x.com/a/status/1234567891", text: "Another post about the session", posted_at: null, media: [] },
    ];
    const [ok] = await importPosts(admin, ["1234567890"], { articleType: "politics", categoryId: POLITICS, publish: true, mode: "article" });
    expect(ok.status).toBe("imported");
    expect(fake.db.tables.articles[0]).toMatchObject({ article_type: "politics", primary_category_id: POLITICS, source_x_post_id: "1234567890", status: "published" });
    const [bad] = await importPosts(admin, ["1234567891"], { articleType: "politics", categoryId: CRICKET, publish: true, mode: "article" });
    expect(bad.status).toBe("failed");
    expect(fake.db.tables.articles).toHaveLength(1);
  }, 60_000);

  it("politicians, parties and regions chosen in Post from X become grouped tags on the story", async () => {
    const { importPosts } = await import("@/features/x-import/service");
    fake.db.tables.x_posts = [{ id: "1234567892", url: "https://x.com/a/status/1234567892", text: "Rally in Lucknow today", posted_at: null, media: [] }];
    fake.db.tables.tags = [];
    const [r] = await importPosts(admin, ["1234567892"], {
      articleType: "politics",
      categoryId: POLITICS,
      publish: true,
      mode: "article",
      details: { tagGroups: { politician: ["Yogi Adityanath"], party: ["BJP"], region: ["Uttar Pradesh"] } },
    });
    expect(r.status).toBe("imported");
    const groups = Object.fromEntries(fake.db.tables.tags.map((t) => [t.slug, t.tag_group]));
    expect(groups).toMatchObject({ "yogi-adityanath": "politician", bjp: "party", "uttar-pradesh": "region" });
    expect(fake.db.tables.article_tags).toHaveLength(3);
  }, 60_000);
});

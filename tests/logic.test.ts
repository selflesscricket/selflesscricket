import { describe, expect, it } from "vitest";
import { filtersToQuery, hasActiveFilters, isFilteredQuery, parseFilters } from "@/features/articles/filters";
import { articleInputSchema, publishProblems } from "@/features/articles/schema";
import { commentSchema, looksAutomated } from "@/features/comments/schema";
import { lexicalToHtml, sanitizeArticleHtml, textToHtml } from "@/lib/sanitize";
import { analyzePrimary, contrastRatio, DEFAULT_PRIMARY, ensureContrast, foregroundFor, normalizeHex, themeCss } from "@/lib/theme";
import { countWords, htmlToText, readingMinutes, safeUrl, slugify, truncate } from "@/lib/utils";

describe("brand color", () => {
  it("normalizes hex input", () => {
    expect(normalizeHex("0984E3")).toBe("#0984e3");
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex("blue")).toBeNull();
    expect(normalizeHex("#12345g")).toBeNull();
  });
  it("picks a readable button text color", () => {
    expect(foregroundFor("#0b1220")).toBe("#ffffff");
    expect(foregroundFor("#ffe600")).toBe("#0b1220");
  });
  it("darkens a pale brand color for links on white", () => {
    const pale = "#7fd3ff";
    expect(contrastRatio(pale, "#ffffff")).toBeLessThan(4.5);
    expect(contrastRatio(ensureContrast(pale, "#ffffff"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
  it("writes CSS variables for the theme, falling back to the default on bad input", () => {
    expect(themeCss("#1f8a4c")).toContain("--brand:#1f8a4c");
    expect(themeCss("javascript:alert(1)")).toContain(`--brand:${DEFAULT_PRIMARY}`);
    expect(themeCss("#000;}body{display:none")).toContain(`--brand:${DEFAULT_PRIMARY}`);
  });
  it("reports contrast problems", () => {
    expect(analyzePrimary("#ffff66").warnings.length).toBeGreaterThan(0);
  });
});

describe("article HTML sanitizing", () => {
  it("removes scripts and event handlers", () => {
    const out = sanitizeArticleHtml('<p onclick="x()">Hi<script>alert(1)</script><img src="https://a.com/x.png" onerror="y()"></p>');
    expect(out).not.toMatch(/script|onclick|onerror/);
    expect(out).toContain('<img src="https://a.com/x.png"');
  });
  it("blocks javascript: links and marks external links", () => {
    expect(sanitizeArticleHtml('<a href="javascript:alert(1)">x</a>')).not.toContain("javascript");
    expect(sanitizeArticleHtml('<a href="https://espn.com">x</a>')).toContain('rel="noopener noreferrer nofollow"');
  });
  it("keeps valid X embeds and drops invalid ones", () => {
    expect(sanitizeArticleHtml('<div data-x-embed="https://x.com/SelflessCricket/status/2081394425016504582"></div>')).toContain("data-x-embed");
    expect(sanitizeArticleHtml('<div data-x-embed="https://evil.com/a">x</div>')).not.toContain("data-x-embed");
  });
  it("converts plain post text to safe paragraphs", () => {
    const html = textToHtml("Line one\nline two\n\n<b>bold?</b> https://x.com/a");
    expect(html).toBe('<p>Line one<br>line two</p><p>&lt;b&gt;bold?&lt;/b&gt; <a href="https://x.com/a">https://x.com/a</a></p>');
  });
  it("converts the old CMS's Lexical JSON", () => {
    const root = { type: "root", children: [{ type: "paragraph", children: [{ type: "text", text: "Rohit ", format: 0 }, { type: "text", text: "Sharma", format: 1 }] }, { type: "paragraph", children: [] }] };
    expect(lexicalToHtml(root)).toBe("<p>Rohit <strong>Sharma</strong></p>");
  });
});

describe("text utilities", () => {
  it("slugifies headlines", () => {
    expect(slugify("Rohit & Kohli: The 2027 ODI World Cup?")).toBe("rohit-and-kohli-the-2027-odi-world-cup");
    expect(slugify("Ravindra Jadeja’s Test Numbers")).toBe("ravindra-jadeja-s-test-numbers");
  });
  it("calculates reading time from content", () => {
    const text = htmlToText(`<p>${"word ".repeat(660)}</p>`);
    expect(countWords(text)).toBe(660);
    expect(readingMinutes(660)).toBe(3);
    expect(readingMinutes(10)).toBe(1);
  });
  it("only accepts http(s) URLs", () => {
    expect(safeUrl("https://x.com/selflesscricket")).toBe("https://x.com/selflesscricket");
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("not a url")).toBeNull();
  });
  it("truncates at a word boundary", () => {
    expect(truncate("Steve Smith is still carrying a young side", 20)).toBe("Steve Smith is…");
  });
});

describe("reader filters", () => {
  it("parses valid filters and ignores invalid ones", () => {
    expect(parseFilters({ type: "opinion", format: "odi", sort: "most_liked", page: "2", read: "bogus" })).toEqual({ type: "opinion", format: "odi", sort: "most_liked", page: 2, q: undefined, period: undefined, read: undefined });
    expect(parseFilters({ sort: "drop table", page: "-5" })).toMatchObject({ sort: "latest", page: 1 });
  });
  it("builds shareable query strings without defaults", () => {
    expect(filtersToQuery({ sort: "latest", page: 1, type: "news" })).toBe("?type=news");
    expect(filtersToQuery({ sort: "trending", period: "7d", page: 3 })).toBe("?sort=trending&period=7d&page=3");
    expect(hasActiveFilters(parseFilters({}))).toBe(false);
  });
  it("treats tracking tags as an unfiltered page (they are not part of the page cache key)", () => {
    expect(isFilteredQuery({ fbclid: "IwAR123", utm_source: "facebook" })).toBe(false);
    expect(isFilteredQuery({ page: "2" })).toBe(true);
    expect(isFilteredQuery({ format: "t20", fbclid: "x" })).toBe(true);
  });
});

describe("guest comments", () => {
  const base = { articleId: "6f1b0c2e-5d1a-4c3b-9a8e-1f2d3c4b5a69", name: "Fan", body: "Great read!", renderedAt: Date.now() - 10_000 };
  it("requires name and text, email optional", () => {
    expect(commentSchema.safeParse(base).success).toBe(true);
    expect(commentSchema.safeParse({ ...base, name: "" }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, email: "bad" }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, email: "" }).success).toBe(true);
  });
  it("rejects link spam and filled honeypots", () => {
    expect(commentSchema.safeParse({ ...base, body: "https://a.com https://b.com https://c.com" }).success).toBe(false);
    expect(commentSchema.safeParse({ ...base, website: "http://spam" }).success).toBe(false);
  });
  it("flags instant submissions as automated", () => {
    expect(looksAutomated(Date.now())).toBe(true);
    expect(looksAutomated(Date.now() - 10_000)).toBe(false);
  });
});

describe("publishing rules", () => {
  const parse = (o: object) => articleInputSchema.parse({ title: "", bodyHtml: "", ...o });
  it("lets drafts be incomplete", () => {
    expect(publishProblems(parse({ intent: "draft" }), "")).toEqual([]);
    expect(publishProblems(parse({ intent: "autosave" }), "")).toEqual([]);
  });
  it("requires a headline, body and category to publish", () => {
    const problems = publishProblems(parse({ intent: "publish" }), "");
    expect(problems).toHaveLength(3);
  });
  it("requires a future time to schedule", () => {
    const ok = { title: "A real headline", primaryCategoryId: "6f1b0c2e-5d1a-4c3b-9a8e-1f2d3c4b5a69" };
    const body = "x".repeat(40);
    expect(publishProblems(parse({ ...ok, intent: "schedule", scheduledFor: new Date(Date.now() - 60_000).toISOString() }), body)).toContain("The scheduled time must be in the future.");
    expect(publishProblems(parse({ ...ok, intent: "schedule", scheduledFor: new Date(Date.now() + 3_600_000).toISOString() }), body)).toEqual([]);
  });
  it("rejects bad slugs and non-http URLs", () => {
    expect(articleInputSchema.safeParse({ title: "x", bodyHtml: "", intent: "draft", slug: "Bad Slug!" }).success).toBe(false);
    expect(articleInputSchema.safeParse({ title: "x", bodyHtml: "", intent: "draft", sourceUrl: "javascript:alert(1)" }).success).toBe(false);
  });
});

describe("duplicate text from X imports", async () => {
  const { distinctSummary, echoes, stripTitleFromBody } = await import("@/lib/dedupe");
  const title = "A chinese women seen Rohit Sharma and immediately stopped him to take a picture.";
  it("hides a summary that only repeats the headline", () => {
    expect(distinctSummary(title, title)).toBeNull();
    expect(distinctSummary(title, `${title} No one comes close to Rohit Sharma in term of International popularity. 🐐`)).toBe("No one comes close to Rohit Sharma in term of International popularity. 🐐");
    expect(distinctSummary("Kohli's 50th ODI hundred", "A look back at a record that once seemed impossible.")).toBe("A look back at a record that once seemed impossible.");
  });
  it("removes the headline from the start of the body", () => {
    expect(stripTitleFromBody(title, `<p>${title}</p><p>Second para</p>`)).toBe("<p>Second para</p>");
    expect(stripTitleFromBody(title, `<p>${title}<br>No one comes close.</p>`)).toBe("<p>No one comes close.</p>");
    expect(stripTitleFromBody("Different headline here", "<p>Body text</p>")).toBe("<p>Body text</p>");
  });
  it("detects echoes regardless of punctuation and case", () => {
    expect(echoes("Rohit Sharma, the GOAT!", "rohit sharma the goat")).toBe(true);
    expect(echoes("Short", "Short but different")).toBe(false);
  });
});

describe("embed-only X articles", () => {
  it("can be published with just an X embed as the body", () => {
    const input = articleInputSchema.parse({ title: "A real headline", bodyHtml: "", intent: "publish", primaryCategoryId: "6f1b0c2e-5d1a-4c3b-9a8e-1f2d3c4b5a69" });
    expect(publishProblems(input, "", true)).toEqual([]);
    expect(publishProblems(input, "", false)).toContain("Write the story body before publishing.");
    expect(publishProblems(input, "Short.", false)).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { sanitizeArticleHtml } from "@/lib/sanitize";

describe("article videos", () => {
  it("keeps Cloudinary videos and drops any other source", () => {
    const ok = '<div data-video="https://res.cloudinary.com/ddrrije43/video/upload/q_auto,vc_auto/selfless-cricket/videos/a.mp4" data-poster="https://res.cloudinary.com/ddrrije43/video/upload/so_1/selfless-cricket/videos/a.jpg"></div>';
    expect(sanitizeArticleHtml(ok)).toBe(ok);
    expect(sanitizeArticleHtml('<p>x</p><div data-video="https://evil.example/a.mp4"></div>')).toBe("<p>x</p>");
    expect(sanitizeArticleHtml('<video src="https://res.cloudinary.com/x/video/upload/a.mp4"></video>')).toBe("");
  });
});

describe("secret sealing", () => {
  it("round-trips and detects tampering", async () => {
    process.env.AUTH_SECRET ||= "x".repeat(40);
    const { seal, unseal } = await import("@/lib/secrets");
    const sealed = seal("AAAA-bearer-token-1234");
    expect(sealed).not.toContain("bearer");
    expect(unseal(sealed)).toBe("AAAA-bearer-token-1234");
    const parts = sealed.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("A") ? "BB" : "AA");
    expect(() => unseal(parts.join("."))).toThrow();
  });
});

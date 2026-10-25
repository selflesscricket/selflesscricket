import { describe, expect, it } from "vitest";
import { isStaleBuildError } from "@/lib/stale-build";

describe("outdated page detection", () => {
  it("recognises errors from a tab left open across a site update", () => {
    const stale = [
      Object.assign(new Error("Loading chunk 4821 failed."), { name: "ChunkLoadError" }),
      new Error("Loading CSS chunk app-layout failed"),
      new TypeError("Failed to fetch dynamically imported module: https://x/_next/static/chunks/a.js"),
      new Error('Server Action "7f3a9c" was not found on the server.'),
      new Error("Failed to find Server Action \"abc\". This request might be from an older or newer deployment."),
    ];
    for (const e of stale) expect(isStaleBuildError(e)).toBe(true);
  });

  it("leaves real errors alone, so they are shown and logged", () => {
    for (const e of [new Error("Cannot read properties of undefined (reading 'title')"), new TypeError("Failed to fetch"), null, undefined]) {
      expect(isStaleBuildError(e)).toBe(false);
    }
  });
});

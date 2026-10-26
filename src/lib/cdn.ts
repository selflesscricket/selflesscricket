import "server-only";
import { after } from "next/server";

/**
 * Public pages are cached at Netlify's edge (close to readers) under this tag; see the headers in next.config.ts.
 * Every save purges the tag, so readers get the new version on their next visit instead of waiting for a timer.
 */
export const PAGE_CACHE_TAG = "pages";

const onNetlify = () => Boolean(process.env.NETLIFY || process.env.SITE_ID || process.env.NETLIFY_PURGE_API_TOKEN);

let lastPurge = 0;

/** Clears every cached public page at the edge now. Returns false (and logs) when it couldn't. */
export async function purgePagesNow(): Promise<{ ok: boolean; error?: string }> {
  if (!onNetlify()) return { ok: false, error: "not running on Netlify" };
  try {
    const { purgeCache } = await import("@netlify/functions");
    await purgeCache({ tags: [PAGE_CACHE_TAG] });
    lastPurge = Date.now();
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("page cache purge failed", error);
    return { ok: false, error };
  }
}

/** The pages readers open most; rebuilt right after a purge so nobody waits on the database for them. */
const WARM_PATHS = ["/", "/cricket", "/politics"];

/**
 * Re-fetches pages through the site's own address, which rebuilds them and stores them in Netlify's cache again.
 * The database is far from the server (Sydney vs. Netlify's region), so a cold page can take seconds; this way the
 * first reader after a save gets a ready page.
 */
async function warm(paths: string[]) {
  const base = process.env.URL || process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return;
  await Promise.all(
    [...new Set(paths)].map((p) => fetch(new URL(p, base), { headers: { "user-agent": "selfless-cricket-warmup" }, cache: "no-store" }).then((r) => r.arrayBuffer()).catch(() => null)),
  );
}

/**
 * Clears every cached public page at the edge, then rebuilds the busiest ones (plus any `extra` pages, e.g. the story
 * just saved). Runs after the response is sent; never fails the save.
 */
export function purgePages(extra: string[] = []) {
  if (!onNetlify()) return;
  const run = async () => {
    // Netlify allows two purges per tag every 5 seconds; a burst of saves needs only one.
    if (Date.now() - lastPurge < 2500) return;
    lastPurge = Date.now();
    try {
      const { purgeCache } = await import("@netlify/functions");
      await purgeCache({ tags: [PAGE_CACHE_TAG] });
      // Give the purge a moment to reach every cache before rebuilding.
      await new Promise((r) => setTimeout(r, 1500));
      await warm([...WARM_PATHS, ...extra]);
    } catch (err) {
      console.error("page cache purge failed", err instanceof Error ? err.message : err);
    }
  };
  try {
    after(run);
  } catch {
    // Outside a request (e.g. a script): purge right away.
    void run();
  }
}

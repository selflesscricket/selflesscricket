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

/**
 * Clears every cached public page at the edge. Runs after the response is sent; never fails the save. Pages are not
 * rebuilt here: the next reader of each page rebuilds it, so a save no longer keeps its function running (and billed)
 * for several extra seconds, nor starts extra page builds for pages nobody opens.
 */
export function purgePages() {
  if (!onNetlify()) return;
  const run = async () => {
    // Netlify allows two purges per tag every 5 seconds; a burst of saves needs only one.
    if (Date.now() - lastPurge < 2500) return;
    lastPurge = Date.now();
    try {
      const { purgeCache } = await import("@netlify/functions");
      await purgeCache({ tags: [PAGE_CACHE_TAG] });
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

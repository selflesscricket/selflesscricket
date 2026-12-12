"use client";

import type { PublicComment } from "@/features/comments/queries";

/** Live numbers for one story, from POST /api/engagement/view. */
export type Engagement = { views: number | null; liked: boolean; likes: number; comments: number; list: PublicComment[] };

const loads = new Map<string, Promise<Engagement | null>>();

/**
 * One request per story view for everything the page shows live: the view count (and recording this visit), the like
 * state and count, and the approved comments. The view count, like button and comment list each call this; they share
 * the same request. `count: false` (previews) reads without recording a visit. The view counter is rendered first on a
 * story page, so its call (with count) is the one that starts the request.
 */
export function loadEngagement(articleId: string, count = true): Promise<Engagement | null> {
  let p = loads.get(articleId);
  if (!p) {
    p = fetch("/api/engagement/view", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ articleId, count }),
      keepalive: true,
    })
      .then((r) => (r.ok ? (r.json() as Promise<Engagement>) : null))
      .catch(() => null);
    loads.set(articleId, p);
    // Fresh numbers the next time the story is opened in this tab.
    p.finally(() => setTimeout(() => loads.delete(articleId), 5000));
  }
  return p;
}

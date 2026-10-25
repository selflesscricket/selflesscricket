"use client";

import { Eye } from "lucide-react";
import { useEffect, useState } from "react";

const exact = new Intl.NumberFormat("en-IN");

/**
 * Records this visit and shows the story's live view count. The page itself is cached, so its built-in count can be
 * minutes old: showing it first and then the live number made the count jump. Only the live number is shown now
 * (the cached one is a fallback if the request fails). Repeat opens by the same visitor within 30 minutes count once.
 */
export function ViewCount({ articleId, initial }: { articleId: string; initial: number }) {
  const [views, setViews] = useState<number | null>(null);
  useEffect(() => {
    // A repeat request (e.g. a remount) is harmless: the server counts one view per visitor per 30 minutes.
    fetch("/api/engagement/view", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ articleId }),
      keepalive: true,
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { views?: number | null } | null) => setViews(typeof d?.views === "number" ? d.views : initial))
      .catch(() => setViews(initial));
  }, [articleId, initial]);
  return (
    <span className="inline-flex items-center gap-1">
      · <Eye className="h-3 w-3" aria-hidden />
      {views === null ? (
        <span className="inline-block h-3 w-12 animate-pulse rounded bg-current opacity-15" aria-label="Loading views" />
      ) : (
        <span className="tabular-nums">
          {exact.format(views)} {views === 1 ? "view" : "views"}
        </span>
      )}
    </span>
  );
}

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: Element) => void } };
  }
}

/**
 * Turns <div data-x-embed="https://x.com/.../status/..."> placeholders into official X embeds.
 * X's widget script is only loaded when the article actually contains an embed.
 */
export function XEmbeds() {
  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLDivElement>("[data-x-embed]");
    if (!nodes.length) return;
    nodes.forEach((node) => {
      if (node.dataset.ready) return;
      node.dataset.ready = "1";
      const url = node.dataset.xEmbed!;
      const quote = document.createElement("blockquote");
      quote.className = "twitter-tweet";
      quote.setAttribute("data-dnt", "true");
      // The post's photos/video are shown in the story itself (with our player), so the embed skips them.
      if (node.dataset.media === "hidden") quote.setAttribute("data-cards", "hidden");
      quote.setAttribute("data-theme", document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light");
      const link = document.createElement("a");
      link.href = url.replace("https://x.com", "https://twitter.com");
      link.textContent = "View this post on X";
      quote.appendChild(link);
      node.replaceChildren(quote);
    });
    if (window.twttr?.widgets) {
      window.twttr.widgets.load();
      return;
    }
    const s = document.createElement("script");
    s.src = "https://platform.twitter.com/widgets.js";
    s.async = true;
    document.body.appendChild(s);
  }, []);
  return null;
}

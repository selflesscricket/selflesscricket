"use client";

import { Eye } from "lucide-react";
import { useEffect, useState } from "react";

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Shows the story's view count and records this visit (one per visitor per day, deduplicated server-side).
 * Starts from the cached count, then shows the live total once the visit is recorded.
 */
export function ViewCount({ articleId, initial }: { articleId: string; initial: number }) {
  const [views, setViews] = useState(initial);
  useEffect(() => {
    const t = setTimeout(() => {
      fetch("/api/engagement/view", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ articleId }),
        keepalive: true,
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { views?: number | null } | null) => typeof d?.views === "number" && setViews(d.views))
        .catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [articleId]);
  return (
    <span className="inline-flex items-center gap-1" title={`${views.toLocaleString("en-IN")} views`}>
      · <Eye className="h-3 w-3" aria-hidden /> <span className="tabular-nums">{compact.format(views)}</span> {views === 1 ? "view" : "views"}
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

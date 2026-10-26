"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/** Most a page preloads by itself; hover / touch still preloads anything beyond that. */
const MAX_PER_PAGE = 30;

/**
 * Makes moving between pages feel instant. Next.js only preloads the loading shell of dynamic pages, so a click still
 * waited for the server. This preloads the full page data for site links as they scroll into view (and on hover or
 * touch), so a click opens the page from memory. Page data is small (a few KB), so the cost is low.
 */
export function LinkPrefetcher() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const done = new Set<string>();
    let budget = MAX_PER_PAGE;
    const internal = (a: HTMLAnchorElement) => {
      const href = a.getAttribute("href") ?? "";
      if (!href.startsWith("/") || href.startsWith("//") || a.target === "_blank" || a.hasAttribute("download")) return null;
      if (/^\/(sc-control|api|_next)(\/|$)/.test(href) || /\.(xml|json|txt|png|jpg)$/.test(href.split("?")[0])) return null;
      const path = href.split("#")[0];
      return path && path !== pathname ? path : null;
    };
    const prefetch = (href: string) => {
      if (done.has(href)) return;
      done.add(href);
      try {
        // "full" = the whole page, not just its loading skeleton.
        router.prefetch(href, { kind: "full" as never });
      } catch {}
    };

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting || budget <= 0) continue;
          const href = internal(e.target as HTMLAnchorElement);
          io.unobserve(e.target);
          if (href && !done.has(href)) {
            budget--;
            prefetch(href);
          }
        }
      },
      { rootMargin: "200px" },
    );
    const watch = (root: ParentNode) => root.querySelectorAll<HTMLAnchorElement>("a[href^='/']").forEach((a) => io.observe(a));
    // Wait until the page is idle, so preloading never competes with the page itself.
    const start = window.setTimeout(() => watch(document), 1200);
    const mo = new MutationObserver((muts) => muts.forEach((m) => m.addedNodes.forEach((n) => n instanceof Element && watch(n))));
    mo.observe(document.body, { childList: true, subtree: true });

    // Intent: hovering or touching a link starts loading it right away, whatever the budget.
    const onIntent = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a");
      const href = a instanceof HTMLAnchorElement ? internal(a) : null;
      if (href) prefetch(href);
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("touchstart", onIntent, { passive: true });

    return () => {
      window.clearTimeout(start);
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("touchstart", onIntent);
    };
  }, [pathname, router]);

  return null;
}

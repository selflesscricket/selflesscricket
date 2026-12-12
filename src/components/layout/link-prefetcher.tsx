"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Makes moving between pages feel quick. Links don't preload by themselves (each preload of a server-rendered page is
 * a separate, billed request to the server, and a page shows dozens of links); instead the full page data starts
 * loading as soon as the reader points at or touches a link, usually a few hundred milliseconds before the click.
 */
export function LinkPrefetcher() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const done = new Set<string>();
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

    const onIntent = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a");
      const href = a instanceof HTMLAnchorElement ? internal(a) : null;
      if (href) prefetch(href);
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("touchstart", onIntent, { passive: true });

    return () => {
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("touchstart", onIntent);
    };
  }, [pathname, router]);

  return null;
}

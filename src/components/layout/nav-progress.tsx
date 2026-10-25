"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * Thin brand-colored bar at the top of the screen that starts the moment an internal link is tapped
 * and finishes when the new page arrives, so navigation always feels responsive.
 * (Used instead of loading.tsx skeletons, which would force HTTP 200 on not-found pages.)
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [progress, setProgress] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest("a");
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      setProgress(8);
      if (timer.current) clearInterval(timer.current);
      timer.current = setInterval(() => setProgress((p) => (p === null ? null : Math.min(90, p + (90 - p) * 0.12))), 180);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  useEffect(() => {
    if (timer.current) clearInterval(timer.current);
    setProgress((p) => (p === null ? null : 100));
    const t = setTimeout(() => setProgress(null), 250);
    return () => clearTimeout(t);
  }, [pathname, search]);

  if (progress === null) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px]" aria-hidden>
      <div className="h-full bg-brand shadow-[0_0_12px_var(--brand)] transition-[width] duration-200 ease-out" style={{ width: `${progress}%` }} />
    </div>
  );
}

"use client";

import { useEffect } from "react";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/** Catches "outdated page" errors that happen outside rendering (button presses, background loads) and reloads once. */
export function StaleBuildGuard() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => isStaleBuildError(e.error ?? e.message) && reloadOnce();
    const onRejection = (e: PromiseRejectionEvent) => isStaleBuildError(e.reason) && reloadOnce();
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}

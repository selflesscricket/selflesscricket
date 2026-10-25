"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/** Keeps the admin shell on screen when something fails; "Try again" re-renders without a full reload. */
export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    // A tab left open across a site update: reload once to pick up the new version.
    if (!(isStaleBuildError(error) && reloadOnce())) console.error(error);
  }, [error]);
  return (
    <div className="mx-auto mt-10 max-w-md rounded-3xl bg-card p-6 text-center shadow-card ring-1 ring-border/60">
      <AlertTriangle className="mx-auto h-8 w-8 text-warning" />
      <h1 className="mt-3 font-display text-xl font-extrabold">Something went wrong</h1>
      <p className="mt-1 text-sm text-muted">
        This was a temporary problem. Anything you were writing in an article is kept on this device and comes back when you reopen it.
      </p>
      <Button className="mt-5" onClick={() => (isStaleBuildError(error) ? window.location.reload() : reset())}><RotateCcw className="h-4 w-4" /> Try again</Button>
    </div>
  );
}

"use client";

import { Home, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { LogoMark } from "@/components/branding/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { isStaleBuildError, reloadOnce } from "@/lib/stale-build";

/** Shown when a public page fails in the browser, instead of the blank "Application error" screen. */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [reloading, setReloading] = useState(false);
  useEffect(() => {
    if (isStaleBuildError(error) && reloadOnce()) setReloading(true);
    else console.error(error);
  }, [error]);

  return (
    <div className="relative isolate flex min-h-[70dvh] flex-col items-center justify-center px-4 py-16 text-center">
      <LogoMark className="h-16 w-16" />
      <h1 className="mt-6 font-display text-2xl font-extrabold sm:text-3xl">{reloading ? "Updating to the latest version…" : "Rain delay! Something went wrong."}</h1>
      <p className="mt-2 max-w-sm text-muted">
        {reloading ? "The site was just updated. This takes a second." : "It was probably a temporary hiccup. Try again, or head back to the home page."}
      </p>
      {!reloading && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => (isStaleBuildError(error) ? window.location.reload() : reset())}><RotateCcw className="h-4 w-4" /> Try again</Button>
          <ButtonLink href="/" variant="secondary" size="lg"><Home className="h-4 w-4" /> Home</ButtonLink>
        </div>
      )}
    </div>
  );
}

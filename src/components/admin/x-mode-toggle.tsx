"use client";

import { Check, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveXImportAction } from "@/features/x-import/actions";
import { cn } from "@/lib/utils";

/**
 * The "X posts" switch. On: imported posts are saved as full articles (text + image in our database).
 * Off: imported posts are only embedded from X; their text and media are not stored.
 */
export function XModeToggle({ initial, compact = false }: { initial: boolean; compact?: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const flip = () => {
    const next = !on;
    setOn(next);
    setSaved(false);
    setError(null);
    start(async () => {
      const r = await saveXImportAction({ storePosts: next });
      if (!r.ok) {
        setOn(!next);
        setError(r.error ?? "Could not save.");
        return;
      }
      setSaved(true);
      setTimeout(() => router.refresh(), 0);
    });
  };

  return (
    <div className={cn("flex items-start gap-4", compact ? "" : "rounded-3xl bg-card p-5 shadow-card ring-1 ring-border/60")}>
      <div className="min-w-0 flex-1">
        <p className="font-display font-extrabold">Save X posts to the website</p>
        <p className="mt-1 text-sm text-muted">
          {on
            ? "On — imported posts become full articles. Their text and image are saved in your database."
            : "Off — imported posts are only embedded from X. Their text and media are not stored; the article shows the live X post."}
        </p>
        <p className="mt-1.5 h-4 text-xs" aria-live="polite">
          {pending ? (
            <span className="inline-flex items-center gap-1 text-muted"><Loader2 className="h-3 w-3 animate-spin" /> Saving…</span>
          ) : error ? (
            <span className="text-danger">{error}</span>
          ) : saved ? (
            <span className="inline-flex items-center gap-1 text-success"><Check className="h-3 w-3" /> Saved — applies to the next import</span>
          ) : null}
        </p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Save X posts to the website"
        onClick={flip}
        disabled={pending}
        className={cn("relative mt-1 inline-flex h-7 w-12 shrink-0 items-center rounded-full transition", on ? "bg-brand" : "bg-border")}
      >
        <span className={cn("inline-block h-5 w-5 rounded-full bg-white shadow transition", on ? "translate-x-6" : "translate-x-1")} />
      </button>
    </div>
  );
}

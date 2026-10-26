"use client";

import { Check, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Portal, useScrollLock } from "@/components/layout/portal";
import { Button } from "@/components/ui/button";
import { PERIODS, READ_TIMES, SORTS } from "@/features/articles/filters";
import type { FacetCounts } from "@/features/articles/queries";
import { cn } from "@/lib/utils";
import { FORMATS, STORY_TYPES } from "@/types/content";

export type FilterKey = "type" | "format" | "period" | "read";
type Key = FilterKey;
const GROUPS: { key: Key; label: string; options: readonly { value: string; label: string }[] }[] = [
  { key: "type", label: "Story type", options: STORY_TYPES },
  { key: "format", label: "Cricket format", options: FORMATS },
  { key: "period", label: "Published", options: PERIODS },
  { key: "read", label: "Reading time", options: READ_TIMES },
];

/**
 * URL-driven filters: every choice is a shareable URL and the server does the filtering.
 * Sort is one swipeable chip row; the rest live in a sheet so the page stays clean.
 */
/** `hide` drops filter groups that don't apply (e.g. "Cricket format" on the Politics page). */
export function FilterBar({ counts, hide = [] }: { counts?: FacetCounts; hide?: Key[] }) {
  const groups = GROUPS.filter((g) => !hide.includes(g.key));
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  useScrollLock(open);

  const push = (next: URLSearchParams) => {
    next.delete("page");
    start(() => router.push(`${pathname}${next.toString() ? `?${next}` : ""}`, { scroll: false }));
  };
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params.toString());
    if (value === null || (key === "sort" && value === "latest")) next.delete(key);
    else next.set(key, value);
    push(next);
  };
  const clear = () => {
    const next = new URLSearchParams();
    if (params.get("q")) next.set("q", params.get("q")!);
    push(next);
  };

  const sort = params.get("sort") ?? "latest";
  const active = groups.flatMap((g) => {
    const v = params.get(g.key);
    const o = g.options.find((x) => x.value === v);
    return o ? [{ key: g.key, label: o.label }] : [];
  });

  return (
    <div className={cn("mb-6 space-y-3 transition-opacity", pending && "opacity-60")} aria-busy={pending}>
      <div className="flex items-center gap-2">
        <div className="no-scrollbar -ml-4 flex flex-1 gap-2 overflow-x-auto pl-4 sm:ml-0 sm:pl-0" role="group" aria-label="Sort by">
          {SORTS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={sort === o.value}
              onClick={() => set("sort", o.value)}
              className={cn(
                "inline-flex h-10 shrink-0 items-center rounded-full px-4 text-sm font-semibold transition",
                sort === o.value ? "bg-fg text-bg" : "bg-card text-muted ring-1 ring-border hover:text-fg",
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border hover:ring-brand"
        >
          <SlidersHorizontal className="h-4 w-4" /> <span className="hidden sm:inline">Filters</span>
          {active.length > 0 && <span className="rounded-full bg-brand px-1.5 text-xs text-brand-fg">{active.length}</span>}
        </button>
      </div>
      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {active.map((a) => (
            <button key={a.key} type="button" onClick={() => set(a.key, null)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-brand/12 px-3 text-xs font-bold text-brand-text">
              {a.label} <X className="h-3.5 w-3.5" />
            </button>
          ))}
          <button type="button" onClick={clear} className="text-xs font-semibold text-muted underline-offset-2 hover:underline">
            Clear all
          </button>
        </div>
      )}

      {open && (
        <Portal>
          <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Filters">
            <button type="button" className="absolute inset-0 bg-black/50 backdrop-blur-sm" aria-label="Close filters" onClick={() => setOpen(false)} />
            <div className="relative max-h-[85dvh] w-full max-w-lg animate-pop overflow-y-auto rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
              <div className="mb-5 flex items-center justify-between">
                <p className="font-display text-lg font-extrabold">Filters</p>
                <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-surface" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-6">
                {groups.map((g) => {
                  const current = params.get(g.key);
                  return (
                    <fieldset key={g.key}>
                      <legend className="mb-2.5 text-xs font-bold tracking-widest text-subtle uppercase">{g.label}</legend>
                      <div className="flex flex-wrap gap-2">
                        {g.options.map((o) => {
                          const on = current === o.value;
                          const n = counts?.[g.key]?.[o.value];
                          // Options that would give an empty page are shown but disabled.
                          const empty = n === 0 && !on;
                          return (
                            <button
                              key={o.value}
                              type="button"
                              aria-pressed={on}
                              disabled={empty}
                              onClick={() => set(g.key, on ? null : o.value)}
                              className={cn(
                                "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition",
                                on ? "bg-brand text-brand-fg" : empty ? "cursor-not-allowed bg-surface text-subtle opacity-50" : "bg-surface hover:bg-border",
                              )}
                            >
                              {on && <Check className="h-4 w-4" />} {o.label}
                              {n !== undefined && <span className={cn("text-xs tabular-nums", on ? "opacity-80" : "text-subtle")}>{n}</span>}
                            </button>
                          );
                        })}
                      </div>
                    </fieldset>
                  );
                })}
              </div>
              <div className="mt-7 flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={clear}>Reset</Button>
                <Button className="flex-1" onClick={() => setOpen(false)}>Show stories</Button>
              </div>
            </div>
          </div>
        </Portal>
      )}
    </div>
  );
}

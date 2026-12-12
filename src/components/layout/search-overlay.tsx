"use client";

import { ArrowRight, ArrowUpRight, Loader2, Search, X } from "lucide-react";
import Link from "@/components/ui/site-link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Portal, useScrollLock } from "./portal";

type Entity = { name: string; slug: string };
type Result = {
  articles: { title: string; slug: string; published_at: string; category: { name: string } | null }[];
  players: Entity[];
  teams: Entity[];
  tournaments: Entity[];
  tags: Entity[];
  categories?: Entity[];
};

const GROUPS: { key: Exclude<keyof Result, "articles">; label: string; prefix: string }[] = [
  { key: "categories", label: "Category", prefix: "/category/" },
  { key: "players", label: "Player", prefix: "/player/" },
  { key: "teams", label: "Team", prefix: "/team/" },
  { key: "tournaments", label: "Tournament", prefix: "/tournament/" },
  { key: "tags", label: "Tag", prefix: "/tag/" },
];

const QUICK = [
  { href: "/search?sort=trending", label: "🔥 Trending now" },
  { href: "/cricket", label: "🏏 Cricket" },
  { href: "/politics", label: "🏛️ Politics" },
  { href: "/best-stories", label: "⭐ Best stories" },
  { href: "/players", label: "Players" },
  { href: "/teams", label: "Teams" },
  { href: "/tournaments", label: "Tournaments" },
];

/** Full-screen search, app style. Results are fetched as you type (debounced, cancellable). */
export function SearchOverlay({ open, onClose, categories }: { open: boolean; onClose: () => void; categories: { href: string; label: string; type?: "cricket" | "politics" }[] }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  // Results remember which search they belong to, so old results never show for a new search.
  const [found, setFound] = useState<{ term: string; result: Result } | null>(null);
  const [loading, setLoading] = useState(false);
  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setFound(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (res.ok) setFound({ term, result: (await res.json()) as Result });
      } catch {
        /* aborted */
      } finally {
        if (!ctrl.signal.aborted) setLoading(false);
      }
    }, 200);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q]);

  // Every time search opens it starts empty, instead of showing the previous search.
  useEffect(() => {
    if (open) return;
    setQ("");
    setFound(null);
  }, [open]);

  if (!open) return null;
  const result = found && found.term === q.trim() ? found.result : null;
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  const entities = result ? GROUPS.flatMap((g) => (result[g.key] ?? []).map((e) => ({ ...e, href: g.prefix + e.slug, label: g.label }))) : [];
  const empty = result && !result.articles.length && !entities.length;

  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex flex-col bg-bg/95 backdrop-blur-xl animate-pop" role="dialog" aria-modal="true" aria-label="Search">
        <div className="mx-auto w-full max-w-2xl px-4 pt-4 sm:pt-[10vh]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (q.trim()) go(`/search?q=${encodeURIComponent(q.trim())}`);
            }}
            className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 shadow-card focus-within:border-fg/25"
          >
            {loading ? <Loader2 className="h-5 w-5 shrink-0 animate-spin text-brand-text" /> : <Search className="h-5 w-5 shrink-0 text-subtle" />}
            <input
              ref={inputRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search stories, players, teams…"
              className="h-14 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-subtle"
              aria-label="Search"
              enterKeyHint="search"
            />
            {q && (
              <button
                type="button"
                onClick={() => (setQ(""), setFound(null), inputRef.current?.focus())}
                className="rounded-full px-2 py-1 text-xs font-semibold text-muted hover:bg-surface hover:text-fg"
              >
                Clear
              </button>
            )}
            <button type="button" onClick={onClose} className="-mr-1 rounded-full p-2 text-muted hover:bg-surface hover:text-fg" aria-label="Close search">
              <X className="h-5 w-5" />
            </button>
          </form>
        </div>

        <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-4 pt-5 pb-28">
          {!result && q.trim().length < 2 && (
            <div className="space-y-6">
              <div>
                <p className="mb-3 text-xs font-bold tracking-widest text-subtle uppercase">Quick links</p>
                <div className="flex flex-wrap gap-2">
                  {QUICK.map((l) => (
                    <Chip key={l.href} onClick={() => go(l.href)}>{l.label}</Chip>
                  ))}
                </div>
              </div>
              {(["cricket", "politics"] as const).map((type) => {
                const list = categories.filter((c) => (c.type ?? "cricket") === type);
                return list.length > 0 ? (
                  <div key={type}>
                    <p className="mb-3 text-xs font-bold tracking-widest text-subtle uppercase">{type === "cricket" ? "Cricket categories" : "Politics categories"}</p>
                    <div className="flex flex-wrap gap-2">
                      {list.map((c) => (
                        <Chip key={c.href} onClick={() => go(c.href)}>{c.label}</Chip>
                      ))}
                    </div>
                  </div>
                ) : null;
              })}
            </div>
          )}
          {empty && (
            <div className="py-16 text-center">
              <p className="font-display text-lg font-bold">No results for “{q.trim()}”</p>
              <p className="mt-1 text-sm text-muted">Try a player, team or tournament name.</p>
            </div>
          )}
          {entities.length > 0 && (
            <div className="mb-5 flex flex-wrap gap-2">
              {entities.map((e) => (
                <Chip key={e.href} onClick={() => go(e.href)}>
                  <span className="text-subtle">{e.label}</span> {e.name}
                </Chip>
              ))}
            </div>
          )}
          {result && result.articles.length > 0 && (
            <ul className="overflow-hidden rounded-2xl border border-border bg-card">
              {result.articles.map((a) => (
                <li key={a.slug} className="border-b border-border last:border-0">
                  <Link href={`/posts/${a.slug}`} onClick={onClose} className="group flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface">
                    <span className="min-w-0 flex-1">
                      {a.category && <span className="block text-[0.75rem] font-bold tracking-wider text-brand-text uppercase">{a.category.name}</span>}
                      <span className="mt-0.5 block font-semibold leading-snug">{a.title}</span>
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-subtle transition group-hover:text-brand-text" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {result && !empty && (
            <button type="button" onClick={() => go(`/search?q=${encodeURIComponent(q.trim())}`)} className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-full py-3 text-sm font-semibold text-brand-text hover:bg-surface">
              All results &amp; filters <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </Portal>
  );
}

function Chip({ children, onClick, className }: { children: React.ReactNode; onClick: () => void; className?: string }) {
  return (
    <button type="button" onClick={onClick} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border border-border bg-card px-4 text-sm font-medium transition hover:border-brand hover:text-brand-text", className)}>
      {children}
    </button>
  );
}

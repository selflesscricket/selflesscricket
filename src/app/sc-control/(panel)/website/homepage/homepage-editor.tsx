"use client";

import { ArrowDown, ArrowUp, ChevronDown, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { saveHomepageAction, searchArticlesAction } from "@/features/homepage/actions";
import type { SectionKind } from "@/features/homepage/queries";
import { cn, formatDate } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

type Section = { id?: string; key?: string; kind: SectionKind; title: string; category_id: string | null; item_limit: number; visible: boolean; picks: string[] };
type Kind = { value: SectionKind; label: string; help: string };

/** Sections that show a list of stories (and so have a "how many" setting). */
const HAS_COUNT = (k: SectionKind) => !["featured", "about", "collaborators", "ad"].includes(k);

/**
 * The homepage, top to bottom. Each section is one row: reorder with the arrows, show/hide with the
 * switch, open "Edit" for its title and options. Nothing changes on the site until "Save homepage".
 */
export function HomepageEditor({ initial, titles: initialTitles, categories, kinds }: { initial: Section[]; titles: Record<string, string>; categories: { id: string; name: string }[]; kinds: Kind[] }) {
  const fresh = () => initial.map((s, i) => ({ ...s, key: s.id ?? String(i) }));
  const [sections, setSections] = useState<Section[]>(fresh);
  const [titles, setTitles] = useState(initialTitles);
  const [open, setOpen] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const update = (key: string, patch: Partial<Section>) => {
    setSections((s) => s.map((x) => (x.key === key ? { ...x, ...patch } : x)));
    setDirty(true);
    setMsg(null);
  };
  const move = (i: number, d: -1 | 1) => {
    if (i + d < 0 || i + d >= sections.length) return;
    const next = [...sections];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    setSections(next);
    setDirty(true);
    setMsg(null);
  };
  const add = (kind: Kind) => {
    const cat = categories[0];
    const key = `new-${Date.now()}`;
    setSections((s) => [...s, { key, kind: kind.value, title: kind.value === "category" && cat ? cat.name : kind.label, category_id: kind.value === "category" ? (cat?.id ?? null) : null, item_limit: 6, visible: true, picks: [] }]);
    setAdding(false);
    setOpen(key);
    setDirty(true);
  };
  const save = () =>
    start(async () => {
      const r = await saveHomepageAction(sections.map((s) => ({ id: s.id, kind: s.kind, title: s.title, category_id: s.category_id, item_limit: s.item_limit, visible: s.visible, picks: s.picks }))).catch(
        () => ({ ok: false as const, error: "Couldn't reach the server. Your changes are still here — press Save again." }),
      );
      if (!r.ok) return setMsg({ ok: false, text: r.error });
      // New sections now have ids, so a second save updates them instead of adding copies.
      setSections((cur) => cur.map((s, i) => ({ ...s, id: r.ids[i] ?? s.id })));
      setDirty(false);
      setMsg({ ok: true, text: "Saved — the homepage is updated." });
    });

  const summary = (s: Section) => {
    if (s.kind === "category") return `${categories.find((c) => c.id === s.category_id)?.name ?? "No category"} · ${s.item_limit} stories`;
    if (s.kind === "featured") return s.picks.length ? `Pinned: ${titles[s.picks[0]] ?? "a story"}` : "Shows the newest story automatically";
    if (s.kind === "editor_picks") return `${s.picks.length} hand-picked stor${s.picks.length === 1 ? "y" : "ies"}`;
    if (HAS_COUNT(s.kind)) return `${s.item_limit} stories`;
    return kinds.find((k) => k.value === s.kind)?.help ?? "";
  };

  return (
    <div className="space-y-3 pb-40 lg:pb-24">
      <ol className="space-y-2.5">
        {sections.map((s, i) => {
          const meta = kinds.find((k) => k.value === s.kind);
          const isOpen = open === s.key;
          return (
            <li key={s.key} className={cn("rounded-3xl bg-card shadow-card ring-1 transition", isOpen ? "ring-2 ring-brand/50" : "ring-border/60", !s.visible && "opacity-60")}>
              <div className="flex items-center gap-2 p-3 sm:gap-3 sm:p-4">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface text-sm font-bold tabular-nums">{i + 1}</span>
                <button type="button" onClick={() => setOpen(isOpen ? null : s.key!)} className="min-w-0 flex-1 text-left" aria-expanded={isOpen}>
                  <span className="block truncate font-semibold">{s.title || meta?.label}</span>
                  <span className="block truncate text-xs text-muted">{meta?.label} · {summary(s)}</span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={s.visible}
                  aria-label={s.visible ? "Shown — tap to hide" : "Hidden — tap to show"}
                  title={s.visible ? "Shown on homepage" : "Hidden"}
                  onClick={() => update(s.key!, { visible: !s.visible })}
                  className={cn("relative inline-flex h-6 w-10 shrink-0 items-center rounded-full transition", s.visible ? "bg-brand" : "bg-border")}
                >
                  <span className={cn("inline-block h-4 w-4 rounded-full bg-white shadow transition", s.visible ? "translate-x-5" : "translate-x-1")} />
                </button>
                <div className="flex shrink-0">
                  <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                  <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Move down" disabled={i === sections.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                </div>
                <Button variant="ghost" size="icon" className="hidden h-9 w-9 sm:inline-flex" aria-label={isOpen ? "Close" : "Edit"} onClick={() => setOpen(isOpen ? null : s.key!)}>
                  <ChevronDown className={cn("h-4 w-4 transition", isOpen && "rotate-180")} />
                </Button>
              </div>

              {isOpen && (
                <div className="space-y-4 border-t border-border p-4 sm:p-5">
                  <p className="text-sm text-muted">{meta?.help}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Title shown on the homepage" htmlFor={`t-${s.key}`}>
                      <Input id={`t-${s.key}`} value={s.title} onChange={(e) => update(s.key!, { title: e.target.value })} />
                    </Field>
                    {s.kind === "category" && (
                      <Field label="Category" htmlFor={`c-${s.key}`}>
                        <Select id={`c-${s.key}`} value={s.category_id ?? ""} onChange={(e) => update(s.key!, { category_id: e.target.value, title: categories.find((c) => c.id === e.target.value)?.name ?? s.title })}>
                          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </Select>
                      </Field>
                    )}
                    {HAS_COUNT(s.kind) && (
                      <Field label="How many stories">
                        <div className="flex h-11 items-center gap-1 rounded-xl bg-surface p-1 sm:w-40">
                          <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Fewer" onClick={() => update(s.key!, { item_limit: Math.max(1, s.item_limit - 1) })}><Minus className="h-4 w-4" /></Button>
                          <span className="flex-1 text-center font-bold tabular-nums">{s.item_limit}</span>
                          <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="More" onClick={() => update(s.key!, { item_limit: Math.min(24, s.item_limit + 1) })}><Plus className="h-4 w-4" /></Button>
                        </div>
                      </Field>
                    )}
                  </div>
                  {(s.kind === "featured" || s.kind === "editor_picks") && (
                    <Field label={s.kind === "featured" ? "Pinned story" : "Stories"}>
                      <Picks max={s.kind === "featured" ? 1 : s.item_limit} picks={s.picks} titles={titles} onChange={(picks, t) => (setTitles((x) => ({ ...x, ...t })), update(s.key!, { picks }))} />
                    </Field>
                  )}
                  <div className="flex justify-end">
                    <Button variant="ghost" size="sm" className="text-danger hover:bg-danger/10" onClick={async () => (await confirmDialog({ title: "Remove this section?", message: "It disappears from the homepage when you save.", confirmLabel: "Remove", danger: true })) && (setSections((x) => x.filter((y) => y.key !== s.key)), setDirty(true))}>
                      <Trash2 className="h-4 w-4" /> Remove section
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {adding ? (
        <div className="rounded-3xl bg-card p-4 shadow-card ring-1 ring-border/60 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display font-extrabold">Add a section</p>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setAdding(false)}><X className="h-4 w-4" /></Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {kinds.map((k) => (
              <button key={k.value} type="button" onClick={() => add(k)} className="rounded-2xl bg-surface p-3 text-left transition hover:bg-brand/10 hover:ring-1 hover:ring-brand/40">
                <span className="block text-sm font-bold">{k.label}</span>
                <span className="block text-xs text-muted">{k.help}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="flex w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-border py-4 text-sm font-semibold text-muted transition hover:border-brand hover:text-brand-text">
          <Plus className="h-4 w-4" /> Add a section
        </button>
      )}

      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 border-t border-border bg-card/95 px-3 py-3 backdrop-blur lg:bottom-0 lg:left-64 lg:px-6">
        <div className="mx-auto flex max-w-6xl items-center gap-2">
          <span className={cn("mr-auto min-w-0 truncate text-sm", msg ? (msg.ok ? "text-success" : "text-danger") : "text-warning")}>
            {msg ? msg.text : dirty ? "Unsaved changes" : ""}
          </span>
          <Button variant="secondary" disabled={!dirty || pending} onClick={() => (setSections(fresh()), setDirty(false), setMsg(null))}>Undo</Button>
          <Button disabled={!dirty || pending} onClick={save}>Save homepage</Button>
        </div>
      </div>
    </div>
  );
}

function Picks({ max, picks, titles, onChange }: { max: number; picks: string[]; titles: Record<string, string>; onChange: (picks: string[], titles: Record<string, string>) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; title: string; published_at: string | null }[]>([]);
  const [focus, setFocus] = useState(false);
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(async () => setResults(await searchArticlesAction(q)), 250);
    return () => clearTimeout(t);
  }, [q, focus]);

  return (
    <div className="space-y-2">
      {picks.length === 0 && <p className="text-sm text-muted">{max === 1 ? "None pinned — the newest story is shown automatically." : "No stories picked yet."}</p>}
      {picks.map((id) => (
        <div key={id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 truncate font-medium">{titles[id] ?? "Unavailable story"}</span>
          <button type="button" onClick={() => onChange(picks.filter((p) => p !== id), {})} aria-label="Remove" className="rounded-full p-1 text-muted hover:bg-border hover:text-danger"><X className="h-4 w-4" /></button>
        </div>
      ))}
      {picks.length < max && (
        <div className="relative">
          <Input value={q} onFocus={() => setFocus(true)} onBlur={() => setTimeout(() => setFocus(false), 150)} onChange={(e) => setQ(e.target.value)} placeholder="Search published stories…" aria-label="Find a story" />
          {focus && results.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-2xl bg-card p-1 shadow-card ring-1 ring-border">
              {results.filter((r) => !picks.includes(r.id)).map((r) => (
                <li key={r.id}>
                  <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => (onChange(max === 1 ? [r.id] : [...picks, r.id], { [r.id]: r.title }), setQ(""))} className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-surface">
                    <span className="line-clamp-1 font-medium">{r.title}</span>
                    <span className="text-xs text-subtle">{formatDate(r.published_at)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

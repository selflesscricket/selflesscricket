"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { saveSettingAction } from "@/features/settings/actions";
import type { Settings } from "@/features/settings/queries";

type Nav = Settings["navigation"];
type Link = { label: string; href: string };

function LinkList({ items, onChange }: { items: Link[]; onChange: (v: Link[]) => void }) {
  const set = (i: number, patch: Partial<Link>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => {
    if (i + d < 0 || i + d >= items.length) return;
    const next = [...items];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2">
      {items.map((l, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <Input value={l.label} onChange={(e) => set(i, { label: e.target.value })} placeholder="Label" aria-label="Label" className="sm:w-48" />
          <Input value={l.href} onChange={(e) => set(i, { href: e.target.value })} placeholder="/about or https://…" aria-label="Link" />
          <span className="flex">
            <Button variant="ghost" size="icon" aria-label="Move up" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Move down" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
            <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
          </span>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...items, { label: "", href: "/" }])}><Plus className="h-4 w-4" /> Add link</Button>
    </div>
  );
}

export function MenusForm({ initial }: { initial: Nav }) {
  const [nav, setNav] = useState<Nav>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveSettingAction("navigation", nav);
      setMsg(r.ok ? { ok: true, text: "Saved. Menus are updated." } : { ok: false, text: r.error ?? "Could not save." });
    });

  return (
    <div className="space-y-5 pb-4">
      <Panel title="Top menu" description="Shown after Home, Categories and Browse.">
        <LinkList items={nav.headerLinks} onChange={(headerLinks) => setNav({ ...nav, headerLinks })} />
      </Panel>
      <Panel title="Browse menu">
        <LinkList items={nav.browse} onChange={(browse) => setNav({ ...nav, browse })} />
      </Panel>
      {nav.footer.map((g, gi) => (
        <Panel
          key={gi}
          title={`Footer column ${gi + 1}`}
          actions={
            <Button variant="ghost" size="sm" className="text-danger" onClick={() => setNav({ ...nav, footer: nav.footer.filter((_, j) => j !== gi) })}>
              Remove column
            </Button>
          }
        >
          <div className="space-y-3">
            <Input value={g.title} onChange={(e) => setNav({ ...nav, footer: nav.footer.map((x, j) => (j === gi ? { ...x, title: e.target.value } : x)) })} placeholder="Column title" aria-label="Column title" className="sm:w-64" />
            <LinkList items={g.links} onChange={(links) => setNav({ ...nav, footer: nav.footer.map((x, j) => (j === gi ? { ...x, links } : x)) })} />
          </div>
        </Panel>
      ))}
      <Button variant="secondary" onClick={() => setNav({ ...nav, footer: [...nav.footer, { title: "New column", links: [] }] })}><Plus className="h-4 w-4" /> Add footer column</Button>

      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-3xl bg-card/95 p-3 shadow-card ring-1 ring-border/60 backdrop-blur lg:bottom-4">
        {msg && <span className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
        <Button onClick={save} disabled={pending}>Save menus</Button>
      </div>
    </div>
  );
}

"use client";

import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { MediaPicker } from "@/components/admin/media/media-picker";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { saveSettingAction } from "@/features/settings/actions";
import type { Settings } from "@/features/settings/queries";

type About = Settings["about"];
type Figure = { label: string; value: string; image?: string };

/** Small square preview + "choose" button backed by the media library. */
function ImagePick({ url, onChange, label }: { url?: string; onChange: (url: string | undefined) => void; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label={label} title={label} className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-surface ring-1 ring-border hover:ring-brand">
        {/* eslint-disable-next-line @next/next/no-img-element -- admin preview of a stored image */}
        {url ? <img src={url} alt="" className="h-full w-full object-cover" /> : <ImagePlus className="h-4 w-4 text-muted" />}
      </button>
      <MediaPicker open={open} onClose={() => setOpen(false)} onSelect={(m) => onChange(m.url)} />
    </>
  );
}

function FigureList({ items, onChange, labelHint, withImage = false }: { items: Figure[]; onChange: (v: Figure[]) => void; labelHint: string; withImage?: boolean }) {
  const set = (i: number, patch: Partial<Figure>) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-2">
      {items.map((f, i) => (
        <div key={i} className="flex items-center gap-2">
          {withImage && <ImagePick url={f.image} onChange={(image) => set(i, { image })} label="Choose mockup image" />}
          <Input value={f.label} placeholder={labelHint} aria-label="Label" onChange={(e) => set(i, { label: e.target.value })} />
          <Input value={f.value} placeholder="e.g. 30K+" aria-label="Value" className="w-28 shrink-0" onChange={(e) => set(i, { value: e.target.value })} />
          <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...items, { label: "", value: "" }])}><Plus className="h-4 w-4" /> Add</Button>
    </div>
  );
}

export function AboutForm({ initial }: { initial: About }) {
  const [about, setAbout] = useState<About>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const brands = about.collaborators;
  const setBrand = (i: number, patch: Partial<{ name: string; logo?: string }>) => setAbout({ ...about, collaborators: brands.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  const save = () =>
    start(async () => {
      const clean = <T extends Figure>(l: T[]) => l.filter((f) => f.label.trim() && f.value.trim()).map((f) => ({ ...f, label: f.label.trim(), value: f.value.trim() }));
      const r = await saveSettingAction("about", {
        platforms: clean(about.platforms),
        stats: clean(about.stats),
        collaborators: brands.filter((b) => b.name.trim()).map((b) => ({ name: b.name.trim(), logo: b.logo })),
      });
      setMsg(r.ok ? { ok: true, text: "Saved." } : { ok: false, text: r.error ?? "Could not save." });
    });

  return (
    <div className="space-y-5">
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Followers by platform" description="The image is the phone mockup shown on the homepage.">
          <FigureList withImage items={about.platforms} onChange={(platforms) => setAbout({ ...about, platforms })} labelHint="e.g. Instagram" />
        </Panel>
        <Panel title="Reach & growth">
          <FigureList items={about.stats} onChange={(stats) => setAbout({ ...about, stats })} labelHint="e.g. Impressions" />
        </Panel>
      </div>
      <Panel title="Partners" description="Brand name and logo.">
        <div className="space-y-2">
          {brands.map((b, i) => (
            <div key={i} className="flex items-center gap-2">
              <ImagePick url={b.logo} onChange={(logo) => setBrand(i, { logo })} label="Choose logo" />
              <Input value={b.name} placeholder="Brand name" aria-label="Brand name" onChange={(e) => setBrand(i, { name: e.target.value })} />
              <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => setAbout({ ...about, collaborators: brands.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
          <Button variant="secondary" size="sm" onClick={() => setAbout({ ...about, collaborators: [...brands, { name: "", logo: undefined }] })}><Plus className="h-4 w-4" /> Add partner</Button>
        </div>
      </Panel>
      {msg && <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <Button onClick={save} disabled={pending}>Save</Button>
    </div>
  );
}

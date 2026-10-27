"use client";

import { ExternalLink, Plus, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { Panel } from "@/components/admin/ui";
import { MediaField } from "@/components/admin/media/media-field";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { saveSettingAction } from "@/features/settings/actions";
import type { Settings } from "@/features/settings/queries";
import { INFO_PAGES } from "@/lib/info-pages";

type Content = Settings["content"];

/** Editable list of two-field rows (timeline years, values). */
function Pairs<T extends Record<string, string>>({ items, keys, placeholders, onChange, wide }: { items: T[]; keys: [keyof T, keyof T]; placeholders: [string, string]; onChange: (v: T[]) => void; wide?: boolean }) {
  const [a, b] = keys;
  const set = (i: number, k: keyof T, v: string) => onChange(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="flex items-start gap-2">
          <Input value={it[a]} onChange={(e) => set(i, a, e.target.value)} placeholder={placeholders[0]} className={wide ? "w-40 shrink-0" : "w-24 shrink-0"} aria-label={placeholders[0]} />
          <Textarea value={it[b]} onChange={(e) => set(i, b, e.target.value)} placeholder={placeholders[1]} rows={2} className="min-h-11" aria-label={placeholders[1]} />
          <Button variant="ghost" size="icon" aria-label="Remove" onClick={() => onChange(items.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
        </div>
      ))}
      <Button variant="secondary" size="sm" onClick={() => onChange([...items, { [a]: "", [b]: "" } as T])}><Plus className="h-4 w-4" /> Add</Button>
    </div>
  );
}

export function ContentForm({ initial }: { initial: Content }) {
  const [c, setC] = useState<Content>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = <K extends keyof Content>(k: K, v: Content[K]) => setC((x) => ({ ...x, [k]: v }));
  const lines = (s: string) => s.split("\n").map((l) => l.trim()).filter(Boolean);

  const save = () =>
    start(async () => {
      const r = await saveSettingAction("content", {
        ...c,
        timeline: c.timeline.filter((t) => t.year.trim() || t.text.trim()),
        values: c.values.filter((v) => v.title.trim() || v.text.trim()),
      });
      setMsg(r.ok ? { ok: true, text: "Saved. The website is updated." } : { ok: false, text: r.error ?? "Could not save." });
    });

  return (
    <div className="space-y-5 pb-4">
      <Panel title="Homepage">
        <div className="space-y-4">
          <Field label="Moving ticker text" htmlFor="ticker" hint="The big outlined words that scroll behind the logo.">
            <Input id="ticker" value={c.tickerText} onChange={(e) => set("tickerText", e.target.value)} />
          </Field>
          <Field label="Photo behind the moving text" hint="Shown on the homepage, behind the scrolling words. Remove it to show the logo badge instead.">
            <div className="max-w-56">
              <MediaField
                ratio={1}
                label="Choose or upload a photo"
                value={c.tickerImage ? { id: "ticker", url: c.tickerImage, alt: "", width: null, height: null, provider: c.tickerImage.startsWith("https://") ? "cloudinary" : "external" } : null}
                onChange={(m) => set("tickerImage", m?.url ?? "")}
              />
            </div>
          </Field>
          <Field label="Tag strip" htmlFor="tags" hint="One per line. Shown in the thin moving strip under the ticker.">
            <Textarea id="tags" value={c.tagStrip.join("\n")} onChange={(e) => set("tagStrip", lines(e.target.value))} rows={4} />
          </Field>
          <Field label="About us (homepage)" htmlFor="homeAbout">
            <Textarea id="homeAbout" value={c.homeAbout} onChange={(e) => set("homeAbout", e.target.value)} rows={4} />
          </Field>
        </div>
      </Panel>

      <Panel title="About page">
        <div className="space-y-4">
          <Field label="Headline" htmlFor="aboutHeadline">
            <Input id="aboutHeadline" value={c.aboutHeadline} onChange={(e) => set("aboutHeadline", e.target.value)} />
          </Field>
          <Field label="Story" htmlFor="aboutParagraphs" hint="Leave an empty line between paragraphs.">
            <Textarea
              id="aboutParagraphs"
              value={c.aboutParagraphs.join("\n\n")}
              onChange={(e) => set("aboutParagraphs", e.target.value.split(/\n\s*\n/))}
              onBlur={() => set("aboutParagraphs", c.aboutParagraphs.map((p) => p.trim()).filter(Boolean))}
              rows={6}
            />
          </Field>
          <Field label="Timeline">
            <Pairs items={c.timeline} keys={["year", "text"]} placeholders={["Year", "What happened"]} onChange={(v) => set("timeline", v)} />
          </Field>
          <Field label="Values">
            <Pairs wide items={c.values} keys={["title", "text"]} placeholders={["Value", "Description"]} onChange={(v) => set("values", v)} />
          </Field>
        </div>
      </Panel>

      <Panel title="Footer">
        <Field label="Footer description" htmlFor="footerBlurb">
          <Textarea id="footerBlurb" value={c.footerBlurb} onChange={(e) => set("footerBlurb", e.target.value)} rows={3} />
        </Field>
      </Panel>

      <Panel
        title="Footer → Information pages"
        description='The 4 pages linked under "Information" in the footer. Start a line with "## " for a heading and "- " for a bullet point. Leave an empty line between paragraphs. Your contact email is added at the end of each page automatically.'
      >
        <div className="space-y-6">
          {INFO_PAGES.map((p) => (
            <div key={p.key} className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor={p.key} className="text-sm font-semibold">{p.title}</label>
                <a href={p.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline">
                  Open page <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <Textarea id={p.key} value={c[p.key]} onChange={(e) => set(p.key, e.target.value)} rows={10} className="font-mono text-sm" />
            </div>
          ))}
        </div>
      </Panel>

      <Panel title="Terms of Use and Copyright" description='Shown on /terms and /copyright. Same format as the privacy policy below.'>
        <div className="space-y-4">
          <Field label="Terms of Use" htmlFor="termsBody">
            <Textarea id="termsBody" value={c.termsBody} onChange={(e) => set("termsBody", e.target.value)} rows={10} className="font-mono text-sm" />
          </Field>
          <Field label="Copyright" htmlFor="copyrightBody">
            <Textarea id="copyrightBody" value={c.copyrightBody} onChange={(e) => set("copyrightBody", e.target.value)} rows={6} className="font-mono text-sm" />
          </Field>
        </div>
      </Panel>

      <Panel title="Privacy policy" description='Start a line with "## " for a heading and "- " for a bullet point. Leave an empty line between paragraphs.'>
        <div className="space-y-4">
          <Field label="Last updated" htmlFor="privacyUpdated">
            <Input id="privacyUpdated" value={c.privacyUpdated} onChange={(e) => set("privacyUpdated", e.target.value)} placeholder="e.g. 24 October 2026" />
          </Field>
          <Field label="Policy text" htmlFor="privacyBody">
            <Textarea id="privacyBody" value={c.privacyBody} onChange={(e) => set("privacyBody", e.target.value)} rows={18} className="font-mono text-sm" />
          </Field>
        </div>
      </Panel>

      <div className="sticky bottom-20 z-10 flex items-center justify-end gap-3 rounded-3xl bg-card/95 p-3 shadow-card ring-1 ring-border/60 backdrop-blur lg:bottom-4">
        {msg && <span className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</span>}
        <Button onClick={save} disabled={pending}>Save page text</Button>
      </div>
    </div>
  );
}

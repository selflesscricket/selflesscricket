"use client";

import { AlertTriangle, Check, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Panel } from "@/components/admin/ui";
import { LogoMark } from "@/components/branding/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { saveSettingAction } from "@/features/settings/actions";
import { analyzePrimary, DEFAULT_PRIMARY, normalizeHex, PALETTES, themeCss } from "@/lib/theme";
import { cn } from "@/lib/utils";

export function AppearanceForm({ saved }: { saved: string }) {
  const router = useRouter();
  const [color, setColor] = useState(saved);
  const [text, setText] = useState(saved);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const valid = normalizeHex(text);
  const report = useMemo(() => analyzePrimary(color), [color]);
  const changed = color !== saved;
  const savedRef = useRef(saved);
  savedRef.current = saved;

  // Live preview: apply the candidate color to this page only, until saved or cancelled.
  useEffect(() => {
    const el = document.getElementById("brand-theme");
    if (!el) return;
    el.innerHTML = themeCss(color);
    // Leaving the page restores whatever is saved (which is the new color after a save).
    return () => {
      el.innerHTML = themeCss(savedRef.current);
    };
  }, [color]);

  const pick = (hex: string) => {
    setColor(hex);
    setText(hex);
    setMessage(null);
  };

  const save = () =>
    start(async () => {
      const r = await saveSettingAction("appearance", { primary: color });
      setMessage(r.ok ? { ok: true, text: "Saved. The new color is live across the website." } : { ok: false, text: r.error ?? "Could not save." });
      if (r.ok) {
        savedRef.current = color;
        // Refresh in the background so the button is free right away.
        setTimeout(() => router.refresh(), 0);
      }
    });

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
      <Panel title="Brand color">
        <div className="space-y-6">
          <div>
            <p className="mb-2 text-sm font-medium">Ready-made palettes</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {PALETTES.map((p) => (
                <li key={p.value}>
                  <button
                    type="button"
                    onClick={() => pick(p.value)}
                    aria-pressed={color === p.value}
                    className={cn("flex w-full items-center gap-2 rounded-xl border p-2 text-left text-sm", color === p.value ? "border-fg" : "border-border hover:border-muted")}
                  >
                    <span className="h-7 w-7 shrink-0 rounded-full" style={{ background: p.value }} />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-muted uppercase">{p.value}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium">Custom color</p>
            <div className="flex items-center gap-3">
              <input type="color" value={color} onChange={(e) => pick(e.target.value)} aria-label="Color picker" className="h-10 w-14 cursor-pointer rounded border border-border bg-card" />
              <Input
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  const hex = normalizeHex(e.target.value);
                  if (hex) setColor(hex);
                }}
                maxLength={7}
                aria-label="Hex color"
                className="w-32 font-mono uppercase"
              />
              {!valid && <span className="text-sm text-danger">Use a hex value like #0984e3</span>}
            </div>
          </div>

          <div className="space-y-1.5 text-sm">
            <p className="flex items-center gap-2">
              {report.buttonContrast >= 3 ? <Check className="h-4 w-4 text-success" /> : <AlertTriangle className="h-4 w-4 text-warning" />}
              Button text contrast {report.buttonContrast.toFixed(1)}:1 {report.buttonContrast >= 3 ? "(readable)" : "(below the 3:1 guideline for bold text)"}
            </p>
            {report.warnings.filter((w) => !w.startsWith("Button")).map((w) => (
              <p key={w} className="flex items-start gap-2 text-muted"><Check className="mt-0.5 h-4 w-4 shrink-0 text-success" /> {w}</p>
            ))}
            <p className="text-xs text-subtle">Text color on buttons is chosen automatically ({report.foreground === "#ffffff" ? "white" : "dark"}).</p>
          </div>

          {message && <p className={cn("text-sm", message.ok ? "text-success" : "text-danger")} role="status">{message.text}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={pending || !changed}>Save color</Button>
            <Button variant="secondary" onClick={() => pick(saved)} disabled={pending || !changed}>Cancel</Button>
            <Button variant="ghost" onClick={() => pick(DEFAULT_PRIMARY)} disabled={pending || color === DEFAULT_PRIMARY}>
              <RotateCcw className="h-4 w-4" /> Reset to default
            </Button>
          </div>
        </div>
      </Panel>

      <Panel title="Preview" description={changed ? "Unsaved — only you can see this." : "This is what readers see."}>
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <LogoMark className="h-10 w-10" />
            <span className="font-display text-lg font-bold tracking-[0.14em] uppercase">Selfless <span className="text-brand-text">Cricket</span></span>
          </div>
          <div className="space-y-2 rounded-2xl border border-border p-4">
            <p className="text-[0.75rem] font-bold tracking-[0.12em] text-brand-text uppercase">International Cricket</p>
            <p className="font-display text-xl font-bold">At 37, Steve Smith Is Still Carrying a Young Australian Side</p>
            <p className="text-sm text-muted">Example card. <a className="text-brand-text underline">Links look like this.</a></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button>Primary button</Button>
            <Button variant="secondary">Secondary</Button>
            <span className="inline-flex h-8 items-center rounded-full bg-brand px-3 text-sm text-brand-fg">Active filter</span>
            <span className="inline-flex h-8 items-center rounded-full border border-border px-3 text-sm">Filter</span>
          </div>
          <div className="rounded-2xl bg-[#0b1018] p-4" data-theme="dark">
            <p className="text-xs text-[#a3acbb]">Dark mode</p>
            <p className="mt-1 text-[#eef1f6]">Readers in dark mode see <span className="font-semibold text-brand-text">this shade</span>.</p>
          </div>
        </div>
      </Panel>
    </div>
  );
}

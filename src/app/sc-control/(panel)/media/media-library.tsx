"use client";

import { Loader2, Search, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUpload } from "@/components/admin/media/use-upload";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Picture } from "@/components/ui/picture";
import { deleteMediaAction, listMediaAction, updateMediaAction } from "@/features/media/actions";
import type { MediaItem } from "@/features/media/service";
import { formatDate } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

export function MediaLibrary() {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: MediaItem[]; pages: number } | null>(null);
  const [active, setActive] = useState<MediaItem | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const { upload, progress, error } = useUpload();

  const load = useCallback(async () => setData(await listMediaAction({ q, page })), [q, page]);
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const onFiles = async (files: File[]) => {
    for (const f of files) await upload(f);
    load();
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-subtle" />
            <Input value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Search descriptions…" className="pl-9" aria-label="Search media" />
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            // Reset, so choosing the same file again still works.
            e.target.value = "";
            void onFiles(files);
          }} />
          <Button onClick={() => fileRef.current?.click()} disabled={progress !== null}>
            {progress !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {progress !== null ? (progress ? `Uploading ${progress}%` : "Preparing…") : "Upload images"}
          </Button>
        </div>
        {error && <p className="text-sm text-danger">{error}</p>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
          {data?.items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setActive(m)} className={`block w-full overflow-hidden rounded-xl border-2 bg-card ${active?.id === m.id ? "border-brand" : "border-transparent"}`}>
                <Picture media={m} ratio={4 / 3} fit="contain" sizes="240px" className="w-full" />
                <span className="block truncate px-2 py-1.5 text-left text-xs text-muted">{m.alt || "Add a description"}</span>
              </button>
            </li>
          ))}
        </ul>
        {data && !data.items.length && <p className="py-10 text-center text-sm text-muted">No images found.</p>}
        {data && data.pages > 1 && (
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <Button size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        )}
      </div>
      <aside className="lg:sticky lg:top-6 lg:self-start">
        {active ? <MediaDetails key={active.id} item={active} onChange={() => load()} onDeleted={() => (setActive(null), load())} /> : <p className="rounded-3xl border-2 border-dashed border-border p-6 text-center text-sm text-muted">Select an image to edit its details.</p>}
      </aside>
    </div>
  );
}

function MediaDetails({ item, onChange, onDeleted }: { item: MediaItem; onChange: () => void; onDeleted: () => void }) {
  const [alt, setAlt] = useState(item.alt);
  const [caption, setCaption] = useState(item.caption ?? "");
  const [msg, setMsg] = useState<{ tone: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    const r = await updateMediaAction({ id: item.id, alt, caption });
    setMsg(r.ok ? { tone: "ok", text: "Saved." } : { tone: "err", text: r.error ?? "Could not save." });
    setBusy(false);
    onChange();
  };
  const remove = async () => {
    if (!(await confirmDialog({ title: "Delete this image?", message: "It is removed permanently.", confirmLabel: "Delete", danger: true }))) return;
    setBusy(true);
    const r = await deleteMediaAction(item.id);
    setBusy(false);
    if (r.ok) onDeleted();
    else setMsg({ tone: "err", text: r.error ?? "Could not delete." });
  };

  return (
    <div className="space-y-4 rounded-3xl bg-card shadow-card ring-1 ring-border/60 p-4">
      <Picture media={item} ratio={16 / 10} fit="contain" sizes="320px" className="w-full rounded-2xl" />
      <p className="text-xs text-muted">
        {item.width && item.height ? `${item.width}×${item.height}` : ""} {item.format?.toUpperCase()} {item.bytes ? `· ${Math.round(item.bytes / 1024)} KB` : ""} · {formatDate(item.created_at)}
        {item.provider === "external" && " · external link"}
      </p>
      <Field label="Description (alt text)" htmlFor="alt" hint="Describe what is in the picture.">
        <Input id="alt" value={alt} onChange={(e) => setAlt(e.target.value)} maxLength={300} />
      </Field>
      <Field label="Caption (optional)" htmlFor="cap">
        <Input id="cap" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={300} />
      </Field>
      {msg && <p className={`text-sm ${msg.tone === "ok" ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <div className="flex gap-2">
        <Button onClick={save} disabled={busy}>Save</Button>
        <Button variant="ghost" className="text-danger" onClick={remove} disabled={busy}><Trash2 className="h-4 w-4" /> Delete</Button>
      </div>
      <Input readOnly value={item.url} onFocus={(e) => e.target.select()} aria-label="Image URL" className="text-xs" />
    </div>
  );
}

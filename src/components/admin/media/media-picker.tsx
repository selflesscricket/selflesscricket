"use client";

import { Check, ImagePlus, Loader2, Search, Upload, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Picture } from "@/components/ui/picture";
import { listMediaAction } from "@/features/media/actions";
import type { MediaItem } from "@/features/media/service";
import { useUpload } from "./use-upload";

export function MediaPicker({ open, onClose, onSelect }: { open: boolean; onClose: () => void; onSelect: (m: MediaItem) => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ items: MediaItem[]; pages: number }>({ items: [], pages: 1 });
  const [loading, setLoading] = useState(false);
  const { upload, progress, error } = useUpload();
  const busy = progress !== null;
  const choose = (m: MediaItem) => {
    onSelect(m);
    onClose();
  };

  const load = useCallback(async (query: string, p: number) => {
    setLoading(true);
    try {
      setData(await listMediaAction({ q: query, page: p }));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      load(q, page);
    }
    if (!open && d.open) d.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when opened
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => load(q, page), 250);
    return () => clearTimeout(t);
  }, [q, page, open, load]);

  const onFile = async (file: File | undefined) => {
    if (!file || busy) return;
    const item = await upload(file);
    if (item) choose(item);
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto h-[min(720px,92dvh)] w-[calc(100%-1.5rem)] max-w-4xl rounded-xl border border-border bg-card p-0 text-fg shadow-2xl backdrop:bg-black/50"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <h2 className="font-semibold">Choose an image</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-muted hover:text-fg" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-subtle" />
            <Input value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Search by description…" className="pl-9" />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              // Reset, so picking the same file again (e.g. after an error) still works.
              e.target.value = "";
              void onFile(file);
            }}
          />
          <Button onClick={() => fileRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {busy ? (progress ? `Uploading ${progress}%` : "Preparing…") : "Upload new"}
          </Button>
        </div>
        {error && <p className="px-4 pt-3 text-sm text-danger">{error}</p>}
        <div
          className="flex-1 overflow-y-auto p-4"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            onFile(e.dataTransfer.files?.[0]);
          }}
        >
          {loading && !data.items.length ? (
            <p className="py-10 text-center text-sm text-muted">Loading…</p>
          ) : data.items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-16 text-center text-muted">
              <ImagePlus className="h-8 w-8" />
              <p>No images yet. Upload one, or drop a file here.</p>
            </div>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
              {data.items.map((m) => (
                <li key={m.id}>
                  {/* One click uses the image. */}
                  <button
                    type="button"
                    onClick={() => choose(m)}
                    disabled={busy}
                    aria-label={`Use ${m.alt || "this image"}`}
                    className="group relative block w-full overflow-hidden rounded-xl border-2 border-transparent transition hover:border-brand focus-visible:border-brand"
                  >
                    <Picture media={m} ratio={4 / 3} fit="contain" sizes="200px" className="w-full" />
                    <span className="absolute top-1.5 right-1.5 rounded-full bg-brand p-1 text-brand-fg opacity-0 transition group-hover:opacity-100">
                      <Check className="h-3 w-3" />
                    </span>
                    <span className="block truncate px-1 py-1 text-left text-xs text-muted">{m.alt || "No description"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-4 py-3">
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
            <Button variant="secondary" size="sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
          <p className="text-xs text-muted">Click an image to use it.</p>
        </div>
      </div>
    </dialog>
  );
}

"use client";

import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Picture } from "@/components/ui/picture";
import type { MediaRef } from "@/types/content";
import { MediaPicker } from "./media-picker";

export type PickedMedia = MediaRef & { id: string };

export function MediaField({ value, onChange, ratio = 16 / 9, label = "Choose image" }: { value: PickedMedia | null; onChange: (m: PickedMedia | null) => void; ratio?: number; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      {value ? (
        <div className="space-y-2">
          <Picture media={value} ratio={ratio} fit="contain" sizes="400px" className="w-full rounded-xl" />
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>Change</Button>
            <Button variant="ghost" size="sm" onClick={() => onChange(null)}>Remove</Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-border text-sm text-muted hover:border-brand hover:text-brand-text"
          style={{ aspectRatio: ratio }}
        >
          <ImagePlus className="h-6 w-6" /> {label}
        </button>
      )}
      <MediaPicker
        open={open}
        onClose={() => setOpen(false)}
        onSelect={(m) => onChange({ id: m.id, url: m.url, alt: m.alt, width: m.width, height: m.height, provider: m.provider })}
      />
    </div>
  );
}

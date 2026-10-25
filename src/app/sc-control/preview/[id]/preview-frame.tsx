"use client";

import { Monitor, Smartphone } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { cn } from "@/lib/utils";

export function PreviewFrame({ id, title, status }: { id: string; title: string; status: string }) {
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  return (
    <div className="flex h-dvh flex-col bg-surface">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-card px-4 py-2">
        <Link href={`/sc-control/articles/${id}`} className="text-sm text-muted hover:text-fg">← Back to editor</Link>
        <span className="hidden min-w-0 flex-1 truncate text-sm font-medium sm:block">{title}</span>
        <StatusBadge status={status} />
        <div className="ml-auto flex rounded-xl border border-border p-0.5" role="group" aria-label="Device">
          {(["desktop", "mobile"] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={device === d}
              onClick={() => setDevice(d)}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded px-3 text-sm", device === d ? "bg-brand text-brand-fg" : "text-muted")}
            >
              {d === "desktop" ? <Monitor className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
              {d === "desktop" ? "Desktop" : "Mobile"}
            </button>
          ))}
        </div>
      </header>
      <div className="flex flex-1 justify-center overflow-hidden p-0 sm:p-4">
        <iframe
          src={`/sc-control/preview/${id}/frame`}
          title="Article preview"
          className={cn("h-full border-border bg-bg transition-all", device === "mobile" ? "w-[390px] max-w-full rounded-xl border-8 shadow-xl" : "w-full sm:rounded-2xl sm:border")}
        />
      </div>
    </div>
  );
}

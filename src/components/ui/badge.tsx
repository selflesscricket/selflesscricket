import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  brand: "bg-brand/12 text-brand-text ring-brand/20",
  neutral: "bg-surface text-muted ring-border",
  success: "bg-success/12 text-success ring-success/20",
  warning: "bg-warning/14 text-warning ring-warning/25",
  danger: "bg-danger/12 text-danger ring-danger/20",
} as const;

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.72rem] font-semibold whitespace-nowrap ring-1 ring-inset", tones[tone], className)}>
      {children}
    </span>
  );
}

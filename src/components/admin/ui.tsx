import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function AdminHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="font-display text-[1.7rem] leading-tight font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, description, children, className, actions }: { title?: string; description?: ReactNode; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("rounded-3xl bg-card shadow-card ring-1 ring-border/60", className)}>
      {(title || actions) && (
        <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div>
            {title && <h2 className="font-display text-base font-extrabold">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
          </div>
          {actions}
        </div>
      )}
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

const STATUS: Record<string, { label: string; tone: "success" | "warning" | "neutral" | "brand" | "danger" }> = {
  published: { label: "Published", tone: "success" },
  scheduled: { label: "Scheduled", tone: "brand" },
  draft: { label: "Draft", tone: "neutral" },
  archived: { label: "Archived", tone: "warning" },
  pending: { label: "Awaiting review", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  hidden: { label: "Hidden", tone: "neutral" },
  new: { label: "New", tone: "brand" },
  read: { label: "Read", tone: "neutral" },
  replied: { label: "Replied", tone: "success" },
};

/** Scheduled articles whose time has passed are live, so they are labelled Published. */
export function StatusBadge({ status, publishedAt }: { status: string; publishedAt?: string | null }) {
  const effective = status === "scheduled" && publishedAt && new Date(publishedAt) <= new Date() ? "published" : status;
  const s = STATUS[effective] ?? { label: effective, tone: "neutral" as const };
  return (
    <Badge tone={s.tone}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {s.label}
    </Badge>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "warning" | "danger" | "success"; children: ReactNode }) {
  const tones = {
    info: "bg-brand/10 ring-brand/25",
    warning: "bg-warning/10 ring-warning/30",
    danger: "bg-danger/10 ring-danger/30",
    success: "bg-success/10 ring-success/30",
  };
  return <div className={cn("rounded-2xl px-4 py-3 text-sm ring-1", tones[tone])}>{children}</div>;
}

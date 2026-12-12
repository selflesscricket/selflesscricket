import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "@/components/ui/site-link";
import type { ReactNode } from "react";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { cn } from "@/lib/utils";

export function SectionHeading({ title, href, linkLabel = "See all", as: Tag = "h2", eyebrow }: { title: string; href?: string; linkLabel?: string; as?: "h1" | "h2"; eyebrow?: string }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-4 sm:mb-6">
      <div>
        {eyebrow && <p className="mb-1 text-[0.72rem] font-bold tracking-[0.2em] text-brand-text uppercase">{eyebrow}</p>}
        <Tag className="flex items-center gap-2.5 font-display text-xl font-extrabold tracking-tight sm:text-2xl">
          <span className="h-6 w-1.5 rounded-full bg-brand" aria-hidden />
          {title}
        </Tag>
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface px-3.5 py-1.5 text-xs font-bold text-fg transition hover:bg-brand hover:text-brand-fg">
          {linkLabel} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

/** Page banner: dark, brand-tinted, with faint cricket line-art. */
export function PageHeader({ eyebrow, title, description, children, icon }: { eyebrow?: string; title: string; description?: string | null; children?: ReactNode; icon?: ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden bg-ink text-white">
      <CricketPattern className="text-white opacity-[0.05]" />
      <div className="pointer-events-none absolute -top-32 -right-20 -z-10 h-80 w-80 rounded-full bg-brand opacity-30 blur-[100px]" />
      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex items-center gap-4">
          {icon}
          <div className="min-w-0">
            {eyebrow && <p className="mb-2 inline-flex rounded-full bg-white/10 px-3 py-1 text-[0.72rem] font-bold tracking-[0.2em] text-white/80 uppercase ring-1 ring-white/15">{eyebrow}</p>}
            <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-balance sm:text-5xl">{title}</h1>
          </div>
        </div>
        {description && <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/65 sm:text-lg">{description}</p>}
        {children}
      </div>
    </header>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card px-6 py-16 text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-surface text-2xl" aria-hidden>🏏</span>
      <p className="font-display text-lg font-bold">{title}</p>
      {children && <div className="mt-1.5 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function Pagination({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  const item = "inline-flex h-10 min-w-10 items-center justify-center rounded-full px-3 text-sm font-semibold transition";
  const nums = Array.from(new Set([1, page - 1, page, page + 1, pages])).filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return (
    <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-1.5">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} className={cn(item, "bg-card ring-1 ring-border hover:ring-brand")} rel="prev" aria-label="Previous page">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      )}
      {nums.map((n, i) => (
        <span key={n} className="contents">
          {i > 0 && n - nums[i - 1] > 1 && <span className="px-1 text-subtle">…</span>}
          <Link href={hrefFor(n)} aria-current={n === page ? "page" : undefined} className={cn(item, n === page ? "bg-brand text-brand-fg" : "bg-card ring-1 ring-border hover:ring-brand")}>
            {n}
          </Link>
        </span>
      ))}
      {page < pages && (
        <Link href={hrefFor(page + 1)} className={cn(item, "bg-card ring-1 ring-border hover:ring-brand")} rel="next" aria-label="Next page">
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </nav>
  );
}

export function Container({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto w-full max-w-7xl px-4 sm:px-6", className)}>{children}</div>;
}

export function Breadcrumbs({ items, light = false }: { items: { name: string; href?: string }[]; light?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("text-xs font-medium", light ? "text-white/55" : "text-subtle")}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden />}
            {it.href ? (
              <Link href={it.href} className={light ? "hover:text-white" : "hover:text-brand-text"}>{it.name}</Link>
            ) : (
              <span className={cn("line-clamp-1", light ? "text-white/80" : "text-muted")} aria-current="page">{it.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

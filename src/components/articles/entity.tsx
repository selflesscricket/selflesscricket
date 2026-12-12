import { ArrowUpRight } from "lucide-react";
import Link from "@/components/ui/site-link";
import type { ReactNode } from "react";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { Picture } from "@/components/ui/picture";
import type { MediaRef } from "@/types/content";

function Initials({ name, big = false }: { name: string; big?: boolean }) {
  const letters = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className={`flex h-full w-full items-center justify-center bg-gradient-to-br from-brand to-brand/60 font-display font-extrabold text-brand-fg ${big ? "text-4xl" : "text-lg"}`} aria-hidden>
      {letters}
    </span>
  );
}

export function EntityAvatar({ name, media, className = "h-16 w-16", big = false }: { name: string; media: MediaRef | null; className?: string; big?: boolean }) {
  return (
    <span className={`block shrink-0 overflow-hidden rounded-2xl ${className}`}>
      {media ? <Picture media={media} ratio={1} sizes="128px" className="h-full w-full" alt={name} /> : <Initials name={name} big={big} />}
    </span>
  );
}

export function EntityDirectory({ items, hrefPrefix }: { items: { id: string; name: string; slug: string; media: MediaRef | null; sub?: string | null }[]; hrefPrefix: string }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((e) => (
        <li key={e.id}>
          <Link href={`${hrefPrefix}${e.slug}`} className="group flex h-full flex-col items-start gap-3 rounded-3xl bg-card p-4 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50 sm:flex-row sm:items-center">
            <EntityAvatar name={e.name} media={e.media} className="h-12 w-12 sm:h-14 sm:w-14" />
            <span className="min-w-0 flex-1">
              <span className="block font-display font-bold leading-tight group-hover:text-brand-text">{e.name}</span>
              {e.sub && <span className="mt-0.5 block truncate text-xs text-muted">{e.sub}</span>}
            </span>
            <ArrowUpRight className="hidden h-4 w-4 shrink-0 text-subtle transition group-hover:text-brand-text sm:block" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Full-width dark profile banner for players, teams and tournaments. */
export function EntityHeader({ eyebrow, name, media, children }: { eyebrow: string; name: string; media: MediaRef | null; children?: ReactNode }) {
  return (
    <header className="relative isolate overflow-hidden bg-ink text-white">
      <CricketPattern className="text-white opacity-[0.05]" />
      <div className="pointer-events-none absolute -bottom-32 -left-20 -z-10 h-80 w-80 rounded-full bg-brand opacity-30 blur-[100px]" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:px-6 sm:py-14">
        <EntityAvatar name={name} media={media} big className="h-24 w-24 ring-4 ring-white/10 sm:h-32 sm:w-32" />
        <div className="min-w-0 space-y-3">
          <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-[0.72rem] font-bold tracking-[0.2em] text-white/80 uppercase ring-1 ring-white/15">{eyebrow}</p>
          <h1 className="font-display text-4xl leading-tight font-extrabold tracking-tight sm:text-6xl">{name}</h1>
          {children}
        </div>
      </div>
    </header>
  );
}

export function FactList({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  const shown = facts.filter((f) => f.value);
  if (!shown.length) return null;
  return (
    <dl className="flex flex-wrap gap-2">
      {shown.map((f) => (
        <div key={f.label} className="rounded-2xl bg-white/[0.07] px-4 py-2 ring-1 ring-white/10">
          <dt className="text-[0.7rem] font-bold tracking-widest text-white/45 uppercase">{f.label}</dt>
          <dd className="text-sm font-semibold">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

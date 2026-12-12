import { Clock, Heart, MessageCircle } from "lucide-react";
import Link from "@/components/ui/site-link";
import { Picture } from "@/components/ui/picture";
import { distinctSummary } from "@/lib/dedupe";
import { cn, formatDate } from "@/lib/utils";
import { FORMATS, STORY_TYPES, type ArticleCard as Card } from "@/types/content";

function Meta({ a, className, light = false }: { a: Card; className?: string; light?: boolean }) {
  return (
    <p className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium", light ? "text-white/70" : "text-subtle", className)}>
      <time dateTime={a.published_at}>{formatDate(a.published_at)}</time>
      <span className="inline-flex items-center gap-1">
        <Clock className="h-3 w-3" aria-hidden /> {a.reading_minutes} min
      </span>
      {a.like_count > 0 && (
        <span className="inline-flex items-center gap-1" aria-label={`${a.like_count} likes`}>
          <Heart className="h-3 w-3" aria-hidden /> {a.like_count}
        </span>
      )}
      {a.comment_count > 0 && (
        <span className="inline-flex items-center gap-1" aria-label={`${a.comment_count} comments`}>
          <MessageCircle className="h-3 w-3" aria-hidden /> {a.comment_count}
        </span>
      )}
    </p>
  );
}

/** Category chip, plus story type / format when they add information. */
export function Kicker({ a, className, onImage = false }: { a: Card; className?: string; onImage?: boolean }) {
  const typeLabel = a.story_type !== "news" ? STORY_TYPES.find((t) => t.value === a.story_type)?.label : null;
  const type = typeLabel && !a.category?.name.toLowerCase().includes(typeLabel.toLowerCase()) ? typeLabel : null;
  const format = FORMATS.find((f) => f.value === a.cricket_format)?.label;
  const chip = onImage ? "bg-black/55 text-white backdrop-blur-md" : "bg-brand/12 text-brand-text";
  return (
    <p className={cn("flex flex-wrap items-center gap-1.5 text-[0.72rem] font-bold tracking-wide uppercase", className)}>
      {a.category && <span className={cn("rounded-full px-2.5 py-1", onImage ? "bg-brand text-brand-fg" : chip)}>{a.category.name}</span>}
      {type && <span className={cn("rounded-full px-2.5 py-1", onImage ? chip : "bg-surface text-muted")}>{type}</span>}
      {format && <span className={cn("rounded-full px-2.5 py-1", onImage ? chip : "bg-surface text-muted")}>{format}</span>}
    </p>
  );
}

/** Big magazine-style story: image fills the card, headline overlaid. */
export function LeadStory({ a }: { a: Card }) {
  const summary = distinctSummary(a.title, a.summary);
  return (
    <article className="group relative isolate overflow-hidden rounded-3xl bg-ink text-white shadow-card">
      <Link href={`/posts/${a.slug}`} className="absolute inset-0 z-10" aria-label={a.title} />
      {/* Full width, but never taller than most of the screen: the whole picture still shows, centred on its blurred backdrop. */}
      <Picture media={a.hero} priority fit="contain" ratio={16 / 9} sizes="(min-width: 1024px) 66vw, 100vw" className="w-full sm:max-h-[min(68vh,560px)]" />
      <div className="absolute inset-0 hidden bg-gradient-to-t from-black via-black/55 to-transparent sm:block" />
      <div className="space-y-3 p-5 sm:absolute sm:inset-x-0 sm:bottom-0 sm:p-8">
        <Kicker a={a} onImage />
        <h2 className="font-display text-[1.65rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-4xl lg:text-[2.75rem]">{a.title}</h2>
        {summary && <p className="line-clamp-2 max-w-2xl text-sm text-white/75 sm:text-base">{summary}</p>}
        <Meta a={a} light />
      </div>
    </article>
  );
}

export function StoryCard({ a, priority = false, className }: { a: Card; priority?: boolean; className?: string }) {
  const summary = distinctSummary(a.title, a.summary);
  return (
    <article className={cn("group relative flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-card ring-1 ring-border/60 transition duration-300 hover:-translate-y-1 hover:ring-brand/40", className)}>
      <div className="relative overflow-hidden">
        <Picture media={a.hero} priority={priority} fit="contain" sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 85vw" className="w-full transition duration-500 group-hover:scale-[1.03]" />
        <Kicker a={a} onImage className="absolute top-3 left-3" />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="font-display text-[1.05rem] leading-snug font-bold tracking-tight text-pretty">
          <Link href={`/posts/${a.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-text">{a.title}</Link>
        </h3>
        {summary && <p className="line-clamp-2 text-sm leading-relaxed text-muted">{summary}</p>}
        <Meta a={a} className="mt-auto pt-1" />
      </div>
    </article>
  );
}

/** Compact row: thumbnail (or big rank number) + headline. */
export function StoryRow({ a, rank }: { a: Card; rank?: number }) {
  return (
    <article className="group relative flex items-center gap-3.5 rounded-2xl p-2 transition hover:bg-surface">
      {rank !== undefined ? (
        <span className="text-outline w-10 shrink-0 text-center font-display text-4xl leading-none font-extrabold tabular-nums" aria-hidden>
          {rank}
        </span>
      ) : null}
      <span className="w-20 shrink-0 overflow-hidden rounded-xl sm:w-24">
        <Picture media={a.hero} ratio={1} fit="contain" sizes="96px" className="w-full" />
      </span>
      <div className="min-w-0 space-y-1">
        {a.category && <p className="text-[0.72rem] font-bold tracking-wide text-brand-text uppercase">{a.category.name}</p>}
        <h3 className="line-clamp-3 font-display text-[0.95rem] leading-snug font-bold">
          <Link href={`/posts/${a.slug}`} className="after:absolute after:inset-0 group-hover:text-brand-text">{a.title}</Link>
        </h3>
        <p className="text-xs text-subtle">{formatDate(a.published_at)}</p>
      </div>
    </article>
  );
}

export function StoryGrid({ items, className }: { items: Card[]; className?: string }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3", className)}>
      {items.map((a, i) => (
        <StoryCard key={a.id} a={a} priority={i < 3} />
      ))}
    </div>
  );
}

/** Swipeable on phones (snap carousel), regular grid on larger screens. */
export function StoryRail({ items, columns = 4 }: { items: Card[]; columns?: 3 | 4 }) {
  return (
    <div
      className={cn(
        "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:overflow-visible sm:px-0 sm:pb-0",
        columns === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3",
      )}
    >
      {items.map((a) => (
        <StoryCard key={a.id} a={a} className="w-[80%] shrink-0 snap-start sm:w-auto" />
      ))}
    </div>
  );
}

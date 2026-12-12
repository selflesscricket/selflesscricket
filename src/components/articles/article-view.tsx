import { Clock, ExternalLink } from "lucide-react";
import Link from "@/components/ui/site-link";
import { LogoMark } from "@/components/branding/logo";
import { Comments } from "@/components/comments/comments";
import { ArticleActions, ShareButtons } from "@/components/sharing/article-actions";
import { Picture } from "@/components/ui/picture";
import type { PublicComment } from "@/features/comments/queries";
import type { Settings } from "@/features/settings/queries";
import { absoluteUrl } from "@/lib/seo";
import { echoes, stripTitleFromBody } from "@/lib/dedupe";
import { sanitizeArticleHtml } from "@/lib/sanitize";
import { formatDate, htmlToText } from "@/lib/utils";
import type { ArticleFull } from "@/types/content";
import { AdSlot } from "./ad-slot";
import { Kicker } from "./article-card";
import { Breadcrumbs } from "./bits";
import { ViewCount, XEmbeds } from "./article-client";
import { ArticleVideos } from "./video-player";

/** The image's own proportions, kept between 4:5 (tall) and 2:1 (wide) so the page stays balanced. */
function heroRatio(m: { width: number | null; height: number | null }): number {
  if (!m.width || !m.height) return 16 / 9;
  return Math.min(2, Math.max(4 / 5, m.width / m.height));
}

/** The article itself. Shared by the public page and the admin preview (preview disables engagement). */
export function ArticleView({
  article: a,
  comments,
  ads,
  breadcrumbs,
  preview = false,
}: {
  article: ArticleFull;
  comments: PublicComment[];
  ads: Settings["ads"];
  breadcrumbs: { name: string; path: string }[];
  preview?: boolean;
}) {
  const url = absoluteUrl(`/posts/${a.slug}`);
  const chips = [
    ...a.players.map((p) => ({ href: `/player/${p.slug}`, name: p.name })),
    ...a.teams.map((t) => ({ href: `/team/${t.slug}`, name: t.name })),
    ...a.tournaments.map((t) => ({ href: `/tournament/${t.slug}`, name: t.name })),
    ...a.tags.map((t) => ({ href: `/tag/${t.slug}`, name: `#${t.name}` })),
  ];
  // Show each piece of text once: no dek, caption or opening paragraph that just repeats the headline.
  // Sanitized again at render (also done on save), so HTML written to the database by any other path is safe too.
  const body = stripTitleFromBody(a.title, sanitizeArticleHtml(a.body_html));
  const bodyStart = htmlToText(body).slice(0, 400);
  const dekRaw = a.subtitle ?? a.summary;
  const dek = dekRaw && !echoes(dekRaw, a.title) && !echoes(dekRaw, bodyStart) ? dekRaw : null;
  const alt = a.hero?.alt ?? "";
  const caption = alt && alt.length < 160 && ![a.title, dekRaw, bodyStart].some((t) => echoes(alt, t)) ? alt : null;
  // Split the body so an in-article ad can sit after the third paragraph.
  const parts = body.split(/(?<=<\/p>)/);
  const head = parts.slice(0, 3).join("");
  const tail = parts.slice(3).join("");

  return (
    <article className="mx-auto max-w-[740px]">
      <Breadcrumbs items={breadcrumbs.map((b, i) => ({ name: b.name, href: i < breadcrumbs.length - 1 ? b.path : undefined }))} />
      <header className="mt-5 space-y-4">
        <Kicker a={a} />
        <h1 className="font-display text-[1.9rem] leading-[1.1] font-extrabold tracking-tight text-balance sm:text-5xl">{a.title}</h1>
        {dek && <p className="text-lg leading-relaxed text-muted sm:text-xl">{dek}</p>}
        <div className="flex items-center gap-3 pt-1">
          <LogoMark className="h-10 w-10" />
          <div className="text-sm">
            <p className="font-bold">{a.author_name}</p>
            <p className="flex flex-wrap items-center gap-x-2 text-xs text-subtle">
              <time dateTime={a.published_at}>{formatDate(a.published_at, "long")}</time>
              <span className="inline-flex items-center gap-1">
                · <Clock className="h-3 w-3" aria-hidden /> {a.reading_minutes} min read
              </span>
              {!preview && <ViewCount articleId={a.id} initial={a.total_views ?? 0} />}
            </p>
          </div>
        </div>
      </header>

      {a.hero && (
        <figure className="-mx-4 mt-7 sm:mx-0">
          {/* Whole image, never cropped: natural proportions, with tall photos framed on a blurred backdrop. */}
          {/* Tall (portrait) photos are capped at most of the screen height, so the headline and text stay close. */}
          <Picture media={a.hero} priority fit="contain" ratio={heroRatio(a.hero)} sizes="(min-width: 768px) 740px, 100vw" className="w-full sm:max-h-[min(75vh,620px)] sm:rounded-3xl" />
          {caption && <figcaption className="mt-2 px-4 text-xs text-subtle sm:px-1">{caption}</figcaption>}
        </figure>
      )}

      <div className="prose-article mt-8">
        <div dangerouslySetInnerHTML={{ __html: head }} />
        {tail && <AdSlot ads={ads} placement="article" />}
        {tail && <div className="mt-[1.1em]" dangerouslySetInnerHTML={{ __html: tail }} />}
      </div>
      <XEmbeds />
      <ArticleVideos />

      {a.source_url && (
        <a href={a.source_url} target="_blank" rel="noopener noreferrer nofollow" className="mt-8 flex items-center gap-3 rounded-2xl bg-card p-4 ring-1 ring-border transition hover:ring-brand">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-fg text-bg">
            <ExternalLink className="h-4 w-4" />
          </span>
          <span className="text-sm">
            <span className="block font-bold">Originally posted on X</span>
            <span className="block text-subtle">View the original post</span>
          </span>
        </a>
      )}

      {chips.length > 0 && (
        <ul className="mt-8 flex flex-wrap gap-2" aria-label="Related topics">
          {chips.map((c) => (
            <li key={c.href}>
              <Link href={c.href} className="inline-flex h-9 items-center rounded-full bg-card px-4 text-sm font-semibold ring-1 ring-border transition hover:ring-brand hover:text-brand-text">
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {!preview && (
        <div className="mt-10 rounded-3xl bg-card p-5 ring-1 ring-border/70">
          <p className="mb-3 font-display font-extrabold">Enjoyed this? Share it with fellow fans</p>
          <ShareButtons url={url} title={a.title} />
        </div>
      )}

      {preview ? (
        <p className="mt-10 rounded-2xl bg-surface p-4 text-center text-sm text-muted">Likes, sharing and comments are disabled in preview.</p>
      ) : (
        <>
          <Comments articleId={a.id} enabled={a.comments_enabled} comments={comments} />
          <ArticleActions articleId={a.id} likeCount={a.like_count} commentCount={a.comment_count} url={url} title={a.title} />
        </>
      )}
    </article>
  );
}

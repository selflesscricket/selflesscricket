"use client";

import { AlertCircle, ArrowLeft, Check, ChevronDown, Copy, ExternalLink, Eye, Loader2, Send } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { MediaField, type PickedMedia } from "@/components/admin/media/media-field";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Textarea } from "@/components/ui/field";
import { duplicateArticleAction, saveArticleAction } from "@/features/articles/actions";
import type { EditorArticle, EditorOptions } from "@/features/articles/admin-queries";
import type { ArticleInput, ArticleIntent } from "@/features/articles/schema";
import { ARTICLE_TYPE_LABELS, ARTICLE_TYPES, type ArticleType } from "@/lib/article-types";
import { emptyGroups, TAG_GROUP_FIELDS, TAG_GROUPS, type GroupedTags } from "@/lib/tag-groups";
import { cn, countWords, formatDateTime, htmlToText, readingMinutes, relativeTime, slugify } from "@/lib/utils";
import { FORMATS, STORY_TYPES } from "@/types/content";
import { MultiSelect } from "./multi-select";
import { RichText } from "./rich-text";
import { confirmDialog } from "@/components/ui/confirm";

type Form = {
  title: string;
  subtitle: string;
  summary: string;
  slug: string;
  bodyHtml: string;
  bodyJson: unknown;
  articleType: ArticleType;
  primaryCategoryId: string;
  categoryIds: string[];
  tagNames: string[];
  /** Politicians / parties / regions (tag names in a Browse group). */
  tagGroups: GroupedTags;
  playerIds: string[];
  teamIds: string[];
  tournamentIds: string[];
  storyType: ArticleInput["storyType"];
  cricketFormat: "" | "test" | "odi" | "t20";
  hero: PickedMedia | null;
  social: PickedMedia | null;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  sourceUrl: string;
  sourceXPostId: string;
  authorName: string;
  commentsEnabled: boolean;
};

function initialForm(a: EditorArticle | null, options?: EditorOptions): Form {
  // An article's tags are split into plain tags and politicians / parties / regions.
  const groupOf = (name: string) => TAG_GROUPS.find((g) => options?.tagGroups?.[g]?.includes(name));
  const allTags = a?.tagNames ?? [];
  return {
    title: a?.title ?? "",
    subtitle: a?.subtitle ?? "",
    summary: a?.summary ?? "",
    slug: a?.slug ?? "",
    bodyHtml: a?.body_html ?? "",
    bodyJson: a?.body_json ?? null,
    // Existing stories are Cricket unless saved as Politics.
    articleType: a?.article_type ?? "cricket",
    primaryCategoryId: a?.primary_category_id ?? "",
    // Extra categories from the old site are preserved, though the editor only asks for one.
    categoryIds: (a?.categoryIds ?? []).filter((id) => id !== a?.primary_category_id),
    tagNames: allTags.filter((t) => !groupOf(t)),
    tagGroups: Object.fromEntries(TAG_GROUPS.map((g) => [g, allTags.filter((t) => groupOf(t) === g)])) as GroupedTags,
    playerIds: a?.playerIds ?? [],
    teamIds: a?.teamIds ?? [],
    tournamentIds: a?.tournamentIds ?? [],
    storyType: a?.story_type ?? "news",
    cricketFormat: a?.cricket_format ?? "",
    hero: a?.hero ?? null,
    social: a?.social ?? null,
    seoTitle: a?.seo_title ?? "",
    seoDescription: a?.seo_description ?? "",
    canonicalUrl: a?.canonical_url ?? "",
    sourceUrl: a?.source_url ?? "",
    sourceXPostId: a?.source_x_post_id ?? "",
    authorName: a?.author_name ?? "Selfless Cricket",
    commentsEnabled: a?.comments_enabled ?? true,
  };
}

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
type Named = { id: string; name: string };
const merge = (a: Named[], b: Named[]) => [...a, ...b.filter((x) => !a.some((y) => y.id === x.id))];
/** After a save, typed names in a picker become the ids of the entries the server created for them. */
const swapNames = (values: string[], made: Named[]) =>
  made.length ? [...new Set(values.map((v) => (isUuid(v) ? v : (made.find((m) => m.name.toLowerCase() === v.toLowerCase().replace(/\s+/g, " "))?.id ?? v))))] : values;

const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

/**
 * One clear top-to-bottom form: story → category → cover image → details → more options → publishing.
 * The only buttons are in the bar pinned to the bottom of the screen; Publish is always the last one.
 */
export function ArticleEditor({ article, options }: { article: EditorArticle | null; options: EditorOptions }) {
  const [form, setForm] = useState<Form>(() => initialForm(article, options));
  const [id, setId] = useState(article?.id);
  const [status, setStatus] = useState(article?.status ?? "draft");
  const [publishedAt, setPublishedAt] = useState(article?.published_at ?? null);
  const [baseUpdatedAt, setBaseUpdatedAt] = useState(article?.updated_at ?? null);
  const [dirty, setDirty] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(article?.updated_at ?? null);
  const [message, setMessage] = useState<{ tone: "error" | "success"; text: string; problems?: string[] } | null>(null);
  const [when, setWhen] = useState<"now" | "later">(article?.status === "scheduled" && article.published_at && new Date(article.published_at) > new Date() ? "later" : "now");
  const [scheduleAt, setScheduleAt] = useState(toLocalInput(status === "scheduled" ? publishedAt : null));
  const [categoryError, setCategoryError] = useState(false);
  const [pending, start] = useTransition();
  const [autosaving, setAutosaving] = useState(false);
  const slugTouched = useRef(Boolean(article?.slug));
  // The save in progress, if any. A button press waits for it (an autosave may be running) instead of being dropped.
  const inflight = useRef<Promise<unknown> | null>(null);
  // Latest id and version, so a save that waited for another one builds on its result rather than stale state.
  const idRef = useRef(id);
  const baseRef = useRef(baseUpdatedAt);
  const categoryRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  // Bumped to remount the rich-text editor when a local backup is restored.
  const [bodyKey, setBodyKey] = useState(0);
  const backupKey = `sc-article-backup:${id ?? "new"}`;

  // A copy of unsaved work lives on this device, so nothing typed is lost if a save fails, the session
  // expires or the page reloads. It is restored on the next visit and cleared once the server has the changes.
  useEffect(() => {
    try {
      const raw = localStorage.getItem(`sc-article-backup:${article?.id ?? "new"}`);
      if (!raw) return;
      const backup = JSON.parse(raw) as { form: Form; at: number };
      if (backup.at <= (article?.updated_at ? Date.parse(article.updated_at) : 0)) return;
      // Backups from before a field existed get its default.
      setForm({ ...initialForm(article, options), ...backup.form, tagGroups: backup.form.tagGroups ?? emptyGroups() });
      setDirty(true);
      setBodyKey((k) => k + 1);
      setMessage({ tone: "success", text: "We restored the changes you hadn't saved yet. Save or publish to keep them." });
    } catch {}
    // Only on first load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => {
      try {
        localStorage.setItem(backupKey, JSON.stringify({ form, at: Date.now() }));
      } catch {}
    }, 400);
    return () => clearTimeout(t);
  }, [dirty, form, backupKey]);

  const set = <K extends keyof Form>(key: K, value: Form[K]) => {
    setForm((f) => {
      const next = { ...f, [key]: value };
      if (key === "title" && !slugTouched.current) next.slug = slugify(String(value));
      return next;
    });
    if (key === "primaryCategoryId") setCategoryError(false);
    setDirty(true);
  };

  // Switching Cricket ↔ Politics keeps everything else, but drops categories that belong to the other type.
  const typeOf = (id: string) => options.categories.find((c) => c.id === id)?.article_type ?? "cricket";
  const changeType = (t: ArticleType) => {
    if (t === form.articleType) return;
    setForm((f) => ({
      ...f,
      articleType: t,
      primaryCategoryId: f.primaryCategoryId && typeOf(f.primaryCategoryId) === t ? f.primaryCategoryId : "",
      categoryIds: f.categoryIds.filter((id) => typeOf(id) === t),
    }));
    setDirty(true);
  };
  const typeCategories = options.categories.filter((c) => c.article_type === form.articleType);
  // Players, teams and tournaments created from this editor, until the page's options are reloaded.
  const [extra, setExtra] = useState<{ players: Named[]; teams: Named[]; tournaments: Named[] }>({ players: [], teams: [], tournaments: [] });
  const playerOptions = merge(options.players, extra.players);
  const teamOptions = merge(options.teams, extra.teams);
  const tournamentOptions = merge(options.tournaments, extra.tournaments);

  const words = countWords(htmlToText(form.bodyHtml));
  const isLive = (status === "published" || status === "scheduled") && !!publishedAt && new Date(publishedAt) <= new Date();
  const isScheduled = status === "scheduled" && !isLive;

  const save = useCallback(
    async (intent: ArticleIntent): Promise<string | null> => {
      if (inflight.current) {
        if (intent === "autosave") return null;
        while (inflight.current) await inflight.current.catch(() => {});
      }
      let done!: () => void;
      inflight.current = new Promise<void>((r) => (done = r));
      try {
        const id = idRef.current;
        const res = await saveArticleAction({
          id,
          title: form.title,
          subtitle: form.subtitle,
          summary: form.summary,
          slug: form.slug,
          bodyHtml: form.bodyHtml,
          bodyJson: form.bodyJson,
          articleType: form.articleType,
          primaryCategoryId: form.primaryCategoryId || null,
          categoryIds: form.categoryIds,
          tagNames: form.tagNames,
          // Always sent (fields are only shown for Politics), so no grouped tag is ever dropped from a story.
          tagGroups: form.tagGroups,
          // Typed names (not ids) are new players/teams/tournaments, created on save.
          playerIds: form.playerIds.filter(isUuid),
          newPlayerNames: form.playerIds.filter((v) => !isUuid(v)),
          newTeamNames: form.teamIds.filter((v) => !isUuid(v)),
          newTournamentNames: form.tournamentIds.filter((v) => !isUuid(v)),
          teamIds: form.teamIds.filter(isUuid),
          tournamentIds: form.tournamentIds.filter(isUuid),
          storyType: form.storyType,
          cricketFormat: form.cricketFormat || null,
          heroMediaId: form.hero?.id ?? null,
          socialMediaId: form.social?.id ?? null,
          seoTitle: form.seoTitle,
          seoDescription: form.seoDescription,
          canonicalUrl: form.canonicalUrl,
          sourceUrl: form.sourceUrl,
          sourceXPostId: form.sourceXPostId,
          authorName: form.authorName,
          commentsEnabled: form.commentsEnabled,
          intent,
          scheduledFor: intent === "schedule" && scheduleAt ? new Date(scheduleAt).toISOString() : null,
          baseUpdatedAt: baseRef.current,
        }).catch((err: unknown) => {
          console.error("save failed", err);
          return null;
        });
        if (!res) {
          // Network drop, server restart or expired session: keep everything on screen (and in the local backup).
          if (intent !== "autosave") {
            setMessage({ tone: "error", text: "Couldn't reach the server, so nothing was lost — your text is still here. Check your connection and press the button again." });
            topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          return null;
        }
        if (!res.ok) {
          if (intent !== "autosave") {
            setMessage({ tone: "error", text: res.error, problems: res.problems });
            // Take the editor straight to the field that needs attention.
            if ((res.problems ?? [res.error]).some((p) => p.toLowerCase().includes("category"))) {
              setCategoryError(true);
              categoryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
            } else {
              topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }
          return null;
        }
        setStatus(res.status);
        setPublishedAt(res.publishedAt);
        baseRef.current = res.updatedAt;
        idRef.current = res.id;
        setBaseUpdatedAt(res.updatedAt);
        setSavedAt(res.updatedAt);
        const made = res.created ?? { players: [], teams: [], tournaments: [] };
        setExtra((x) => ({
          players: merge(x.players, made.players),
          teams: merge(x.teams, made.teams),
          tournaments: merge(x.tournaments, made.tournaments),
        }));
        setForm((f) => ({
          ...f,
          slug: res.slug,
          playerIds: swapNames(f.playerIds, made.players),
          teamIds: swapNames(f.teamIds, made.teams),
          tournamentIds: swapNames(f.tournamentIds, made.tournaments),
        }));
        setDirty(false);
        try {
          localStorage.removeItem(backupKey);
          localStorage.removeItem("sc-article-backup:new");
        } catch {}
        if (!id) {
          setId(res.id);
          window.history.replaceState(null, "", `/sc-control/articles/${res.id}`);
        }
        const labels: Partial<Record<ArticleIntent, string>> = {
          draft: "Draft saved.",
          publish: isLive ? "Changes are live." : "Published! The story is now live on the website.",
          schedule: "Scheduled. It will go live automatically.",
          unpublish: "Unpublished. The story is now a draft.",
        };
        if (labels[intent]) {
          setMessage({ tone: "success", text: labels[intent]! });
          topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return res.id;
      } finally {
        inflight.current = null;
        done();
      }
    },
    [form, scheduleAt, isLive, backupKey],
  );

  // Autosave drafts 3 seconds after the last change. Live stories are only saved on "Update".
  useEffect(() => {
    if (!dirty || status !== "draft" || !form.title.trim()) return;
    const t = setTimeout(async () => {
      setAutosaving(true);
      await save("autosave");
      setAutosaving(false);
    }, 3000);
    return () => clearTimeout(t);
  }, [dirty, status, form, save]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const act = (intent: ArticleIntent) => start(async () => void (await save(intent)));
  const publish = () => {
    if (!form.primaryCategoryId) {
      setCategoryError(true);
      setMessage({ tone: "error", text: "Pick a category before publishing." });
      categoryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (when === "later") {
      if (!scheduleAt) return setMessage({ tone: "error", text: "Pick the date and time to publish." });
      return act("schedule");
    }
    act("publish");
  };

  const preview = () =>
    start(async () => {
      const savedId = !id || (dirty && status === "draft") ? await save("draft") : id;
      if (dirty && status !== "draft") setMessage({ tone: "error", text: "Preview shows the last saved version. Press Update to include your latest changes." });
      if (savedId) window.open(`/sc-control/preview/${savedId}`, "_blank");
    });

  const saveState = autosaving ? (
    <span className="inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Saving…</span>
  ) : dirty ? (
    <span className="text-warning">Unsaved changes</span>
  ) : savedAt ? (
    <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-success" /> Saved {relativeTime(savedAt)}</span>
  ) : (
    <span>Not saved yet</span>
  );

  const publishLabel = status === "draft" || status === "archived" ? (when === "later" ? "Schedule" : "Publish") : isScheduled ? (when === "later" ? "Update schedule" : "Publish now") : "Update";

  return (
    <div className="mx-auto max-w-3xl pb-40 lg:pb-28" ref={topRef}>
      <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Link href="/sc-control/articles" className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-sm font-semibold text-muted hover:bg-surface hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Articles
        </Link>
        <StatusBadge status={status} publishedAt={publishedAt} />
        {isScheduled && publishedAt && <span className="text-sm font-semibold text-brand-text">Goes live {formatDateTime(publishedAt)} IST</span>}
        {isLive && (
          <a href={`/posts/${form.slug}`} target="_blank" className="ml-auto inline-flex items-center gap-1 text-sm font-semibold text-brand-text hover:underline">
            View on website <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {message && (
        <div role={message.tone === "error" ? "alert" : "status"} className={cn("mb-5 rounded-2xl px-4 py-3 text-sm ring-1", message.tone === "error" ? "bg-danger/10 ring-danger/30" : "bg-success/10 ring-success/30")}>
          <p className="flex items-center gap-2 font-semibold">
            {message.tone === "error" ? <AlertCircle className="h-4 w-4 shrink-0 text-danger" /> : <Check className="h-4 w-4 shrink-0 text-success" />}
            {message.text}
          </p>
          {message.problems && message.problems.length > 1 && <ul className="mt-1 list-disc pl-8">{message.problems.slice(1).map((p) => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}

      <div className="space-y-4">
        <Section step={1} title="Your story">
          <textarea
            value={form.title}
            onChange={(e) => set("title", e.target.value.replace(/\n/g, ""))}
            placeholder="Write the headline…"
            rows={2}
            maxLength={200}
            aria-label="Headline"
            className="w-full resize-none bg-transparent font-display text-2xl leading-tight font-extrabold outline-none placeholder:text-subtle sm:text-3xl"
          />
          <Textarea value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={400} rows={2} placeholder="One-line summary (optional) — shown on cards and in Google" aria-label="Summary" />
          <div>
            <RichText key={bodyKey} initialHtml={form.bodyHtml} onChange={(html, json) => (set("bodyHtml", html), set("bodyJson", json))} onCover={(m) => {
              if (form.hero) return false;
              set("hero", m);
              return true;
            }} />
            <p className="mt-1.5 text-xs text-subtle">{words} words · about {readingMinutes(words)} min read</p>
          </div>
        </Section>

        <Section step={2} title="Type & category" hint="Required to publish" refEl={categoryRef} error={categoryError}>
          <div className="inline-flex rounded-full bg-surface p-1" role="radiogroup" aria-label="Article type">
            {ARTICLE_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={form.articleType === t}
                onClick={() => changeType(t)}
                className={cn("h-9 rounded-full px-5 text-sm font-bold transition", form.articleType === t ? "bg-fg text-bg shadow" : "text-muted hover:text-fg")}
              >
                {ARTICLE_TYPE_LABELS[t]}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Category">
            {typeCategories.length === 0 && <p className="text-sm text-muted">No {ARTICLE_TYPE_LABELS[form.articleType]} categories yet. Add them in Website → Categories.</p>}
            {typeCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={form.primaryCategoryId === c.id}
                onClick={() => set("primaryCategoryId", c.id)}
                className={cn(
                  "inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition",
                  form.primaryCategoryId === c.id ? "bg-brand text-brand-fg" : "bg-surface hover:bg-border",
                )}
              >
                {form.primaryCategoryId === c.id && <Check className="h-4 w-4" />} {c.name}
              </button>
            ))}
          </div>
          {categoryError && <p className="text-sm font-semibold text-danger">Pick one category to publish this story.</p>}
        </Section>

        <Section step={3} title="Cover image" hint="Optional">
          <div className="max-w-md">
            <MediaField value={form.hero} onChange={(m) => set("hero", m)} label="Choose or upload a cover image" />
          </div>
        </Section>

        <Section step={4} title="Story details" hint="Optional — helps readers filter and find it">
          <Field label="Type of story">
            <Chips value={form.storyType ?? "news"} options={STORY_TYPES} onChange={(v) => set("storyType", v as Form["storyType"])} />
          </Field>
          {/* Cricket-only details are hidden for Politics stories (anything already linked is kept). */}
          {form.articleType === "cricket" && (
            <Field label="Cricket format">
              <Chips value={form.cricketFormat} options={[{ value: "", label: "Not specific" }, ...FORMATS]} onChange={(v) => set("cricketFormat", v as Form["cricketFormat"])} />
            </Field>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {form.articleType === "cricket" && (
              <>
                <Field label="Players" hint="Not in a list? Type the name and press Enter: it's added when you save (same for teams and tournaments).">
                  <MultiSelect creatable options={playerOptions} value={form.playerIds} onChange={(v) => set("playerIds", v)} placeholder="Search or add players" />
                </Field>
                <Field label="Teams"><MultiSelect creatable options={teamOptions} value={form.teamIds} onChange={(v) => set("teamIds", v)} placeholder="Search or add teams" /></Field>
                <Field label="Tournaments"><MultiSelect creatable options={tournamentOptions} value={form.tournamentIds} onChange={(v) => set("tournamentIds", v)} placeholder="Search or add tournaments" /></Field>
              </>
            )}
            {form.articleType === "politics" &&
              TAG_GROUP_FIELDS.map((f) => (
                <Field key={f.group} label={f.label} hint={f.group === "politician" ? "Not in a list? Type the name and press Enter: it's added when you save." : undefined}>
                  <MultiSelect
                    creatable
                    options={(options.tagGroups?.[f.group] ?? []).map((t) => ({ id: t, name: t }))}
                    value={form.tagGroups[f.group]}
                    onChange={(v) => set("tagGroups", { ...form.tagGroups, [f.group]: v })}
                    placeholder={f.placeholder}
                  />
                </Field>
              ))}
            <Field label="Tags" hint="Press Enter to add a new tag.">
              <MultiSelect creatable options={options.tags.map((t) => ({ id: t, name: t }))} value={form.tagNames} onChange={(v) => set("tagNames", v)} placeholder="Add tags" />
            </Field>
          </div>
        </Section>

        <details className="group rounded-3xl bg-card shadow-card ring-1 ring-border/60">
          <summary className="flex list-none items-center justify-between gap-3 px-5 py-4 sm:px-6">
            <span>
              <span className="block font-display font-extrabold">More options</span>
              <span className="block text-xs text-muted">Google &amp; sharing, web address, author, source link. All optional.</span>
            </span>
            <ChevronDown className="h-5 w-5 shrink-0 text-muted transition group-open:rotate-180" />
          </summary>
          <div className="space-y-4 border-t border-border px-5 py-5 sm:px-6">
            <Field label="Google title" htmlFor="seoTitle" hint={`${form.seoTitle.length}/70 · leave empty to use the headline`}>
              <Input id="seoTitle" value={form.seoTitle} onChange={(e) => set("seoTitle", e.target.value)} maxLength={70} placeholder={form.title} />
            </Field>
            <Field label="Google description" htmlFor="seoDescription" hint={`${form.seoDescription.length}/170 · leave empty to use the summary`}>
              <Textarea id="seoDescription" value={form.seoDescription} onChange={(e) => set("seoDescription", e.target.value)} maxLength={170} rows={2} />
            </Field>
            <Field label="Image when shared on WhatsApp / X" hint="Leave empty to use the cover image.">
              <div className="max-w-xs"><MediaField value={form.social} onChange={(m) => set("social", m)} ratio={1200 / 630} label="Choose sharing image" /></div>
            </Field>
            <Field label="Web address" htmlFor="slug" hint={`selflesscricket.com/posts/${form.slug || "…"}`}>
              <Input id="slug" value={form.slug} onChange={(e) => ((slugTouched.current = true), set("slug", slugify(e.target.value, 120)))} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Author" htmlFor="author"><Input id="author" value={form.authorName} onChange={(e) => set("authorName", e.target.value)} /></Field>
              <Field label="Original source link" htmlFor="source" hint="Shown as “Originally posted on X”."><Input id="source" value={form.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} placeholder="https://x.com/…" /></Field>
            </div>
            <Field label="Canonical URL" htmlFor="canonical" hint="Only if this story was first published on another website.">
              <Input id="canonical" value={form.canonicalUrl} onChange={(e) => set("canonicalUrl", e.target.value)} />
            </Field>
          </div>
        </details>

        <Section step={5} title="Publishing">
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="When to publish">
            {(["now", "later"] as const).map((w) => (
              <button
                key={w}
                type="button"
                role="radio"
                aria-checked={when === w}
                onClick={() => setWhen(w)}
                className={cn("rounded-2xl p-4 text-left ring-1 transition", when === w ? "bg-brand/10 ring-2 ring-brand" : "bg-surface ring-border hover:ring-fg/20")}
              >
                <span className="block font-bold">{w === "now" ? "Publish now" : "Schedule for later"}</span>
                <span className="block text-xs text-muted">{w === "now" ? "Goes live as soon as you press Publish." : "Pick a date and time; it goes live automatically."}</span>
              </button>
            ))}
          </div>
          {when === "later" && <Input type="datetime-local" value={scheduleAt} onChange={(e) => setScheduleAt(e.target.value)} aria-label="Publish date and time" className="sm:max-w-xs" />}
          <Checkbox label="Allow comments" checked={form.commentsEnabled} onChange={(e) => set("commentsEnabled", e.target.checked)} />
          {status !== "draft" && (
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button variant="secondary" size="sm" onClick={async () => (await confirmDialog({ title: "Unpublish this story?", message: "It comes off the website and becomes a draft.", confirmLabel: "Unpublish", danger: true })) && act("unpublish")} disabled={pending}>
                Unpublish
              </Button>
              {id && (
                <Button variant="ghost" size="sm" onClick={() => start(() => duplicateArticleAction(id))} disabled={pending}>
                  <Copy className="h-4 w-4" /> Duplicate
                </Button>
              )}
            </div>
          )}
        </Section>
      </div>

      {/* The one action bar: always at the bottom of the screen, Publish last. */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 transform-gpu border-t border-border bg-card/95 px-3 py-3 backdrop-blur lg:bottom-0 lg:left-64 lg:px-6">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <span className="mr-auto hidden text-xs text-muted sm:block" aria-live="polite">{saveState}</span>
          <Button variant="ghost" onClick={preview} disabled={pending} className="px-3 sm:px-5">
            <Eye className="h-4 w-4" /> <span className="hidden sm:inline">Preview</span>
          </Button>
          {(status === "draft" || status === "archived") && (
            <Button variant="secondary" onClick={() => act("draft")} disabled={pending} className="flex-1 sm:flex-none">
              Save draft
            </Button>
          )}
          <Button onClick={publish} disabled={pending} className="flex-1 sm:flex-none">
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {publishLabel}
          </Button>
        </div>
        <p className="mt-1 text-center text-[0.72rem] text-muted sm:hidden" aria-live="polite">{saveState}</p>
      </div>
    </div>
  );
}

function Section({ step, title, hint, children, refEl, error }: { step: number; title: string; hint?: string; children: ReactNode; refEl?: React.RefObject<HTMLElement | null>; error?: boolean }) {
  return (
    <section ref={refEl} className={cn("scroll-mt-24 space-y-4 rounded-3xl bg-card p-5 shadow-card ring-1 sm:p-6", error ? "ring-2 ring-danger" : "ring-border/60")}>
      <div className="flex items-baseline gap-3">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand/12 text-sm font-extrabold text-brand-text">{step}</span>
        <h2 className="font-display text-lg font-extrabold">{title}</h2>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

function Chips({ value, options, onChange }: { value: string; options: readonly { value: string; label: string }[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn("inline-flex h-9 items-center rounded-full px-4 text-sm font-semibold transition", value === o.value ? "bg-fg text-bg" : "bg-surface hover:bg-border")}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

"use client";

import { Check, CheckCircle2, ExternalLink, ImagePlus, KeyRound, Link2, Loader2, Lock, Pencil, RefreshCw, Search, Send, ShieldCheck, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import type { PickedMedia } from "@/components/admin/media/media-field";
import { MediaPicker } from "@/components/admin/media/media-picker";
import { Notice, Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { MultiSelect } from "@/components/admin/editor/multi-select";
import {
  createArticleFromPostAction,
  fetchSinglePostAction,
  importPostsAction,
  listPostsAction,
  loadOlderAction,
  removeXTokenAction,
  saveXAccountAction,
  saveXTokenAction,
  syncAccountAction,
  type XTokenStatus,
} from "@/features/x-import/actions";
import type { StoredPost } from "@/features/x-import/service";
import type { ImportDetails } from "@/features/x-import/actions";
import { ARTICLE_TYPE_LABELS, ARTICLE_TYPES, type ArticleType } from "@/lib/article-types";
import { emptyGroups, TAG_GROUP_FIELDS, type GroupedTags, type TagGroup } from "@/lib/tag-groups";
import { cn, formatDate, relativeTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";
import { X_ACCOUNT_IMPORT_ENABLED } from "@/features/x-import/config";

type Category = { id: string; name: string; article_type: ArticleType };

/** Start on the type of the remembered category (Cricket when there is none). */
const typeFor = (categories: Category[], id: string): ArticleType => categories.find((c) => c.id === id)?.article_type ?? "cricket";

/**
 * Optional cover image: choose from the media library or upload. Without one, the post's own photo (or its video's
 * thumbnail) becomes the cover.
 */
function CoverPicker({ value, onChange, dark }: { value: PickedMedia | null; onChange: (m: PickedMedia | null) => void; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => (value ? onChange(null) : setOpen(true))}
        title={value ? "Remove the chosen cover" : "Choose or upload a cover image (optional)"}
        className={cn(
          "inline-flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition",
          dark ? "bg-white/10 text-white ring-1 ring-white/15 hover:bg-white/20" : "bg-surface ring-1 ring-border hover:ring-fg/25",
        )}
      >
        {value ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- tiny preview of the chosen cover */}
            <img src={value.url} alt="" className="h-6 w-9 rounded object-cover" /> Cover chosen <X className="h-3.5 w-3.5" />
          </>
        ) : (
          <>
            <ImagePlus className="h-4 w-4" /> Cover (optional)
          </>
        )}
      </button>
      <MediaPicker open={open} onClose={() => setOpen(false)} onSelect={(m) => (onChange(m as PickedMedia), setOpen(false))} />
    </>
  );
}

/** Cricket / Politics, then a category of that type. Switching type clears a category of the other type. */
function TypeAndCategory({
  categories,
  type,
  categoryId,
  onChange,
  dark,
}: {
  categories: Category[];
  type: ArticleType;
  categoryId: string;
  onChange: (type: ArticleType, categoryId: string) => void;
  dark?: boolean;
}) {
  const cls = dark ? "border-white/15 bg-white/10 text-white [&>option]:text-black" : "";
  return (
    <>
      <Select
        value={type}
        onChange={(e) => {
          const t = e.target.value as ArticleType;
          onChange(t, typeFor(categories, categoryId) === t ? categoryId : "");
        }}
        aria-label="Article type"
        className={cn("sm:w-36", cls)}
      >
        {ARTICLE_TYPES.map((t) => <option key={t} value={t}>{ARTICLE_TYPE_LABELS[t]}</option>)}
      </Select>
      <Select value={categoryId} onChange={(e) => onChange(type, e.target.value)} aria-label="Category" className={cn("sm:w-56", cls)}>
        <option value="">Choose category…</option>
        {categories.filter((c) => c.article_type === type).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Select>
    </>
  );
}
type Pickers = { players: { id: string; name: string }[]; teams: { id: string; name: string }[]; tagGroups: Record<TagGroup, string[]> };
type Props = { account: string; token: XTokenStatus; categories: Category[]; pickers: Pickers; defaultCategoryId: string; storePosts: boolean; checkedAt: string | null; moreOlder: boolean };

type Details = { players: string[]; teams: string[]; tagGroups: GroupedTags };
const emptyDetails = (): Details => ({ players: [], teams: [], tagGroups: emptyGroups() });
const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
/** Picked values are ids; typed values are names of new players/teams, created on import. Only the chosen type's fields are sent. */
const detailsPayload = (d: Details, type: ArticleType): ImportDetails =>
  type === "cricket"
    ? { playerIds: d.players.filter(isUuid), newPlayerNames: d.players.filter((v) => !isUuid(v)), teamIds: d.teams.filter(isUuid), newTeamNames: d.teams.filter((v) => !isUuid(v)) }
    : { tagGroups: d.tagGroups };

/** The story's key details, like in the editor: players and teams for Cricket; politicians, parties and region for Politics. */
function DetailsFields({ type, value, onChange, pickers }: { type: ArticleType; value: Details; onChange: (d: Details) => void; pickers: Pickers }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {type === "cricket" ? (
        <>
          <Field label="Players"><MultiSelect creatable options={pickers.players} value={value.players} onChange={(v) => onChange({ ...value, players: v })} placeholder="Search or add players" /></Field>
          <Field label="Teams"><MultiSelect creatable options={pickers.teams} value={value.teams} onChange={(v) => onChange({ ...value, teams: v })} placeholder="Search or add teams" /></Field>
        </>
      ) : (
        TAG_GROUP_FIELDS.map((f) => (
          <Field key={f.group} label={f.label}>
            <MultiSelect
              creatable
              options={(pickers.tagGroups?.[f.group] ?? []).map((t) => ({ id: t, name: t }))}
              value={value.tagGroups[f.group]}
              onChange={(v) => onChange({ ...value, tagGroups: { ...value.tagGroups, [f.group]: v } })}
              placeholder={f.placeholder}
            />
          </Field>
        ))
      )}
    </div>
  );
}

/**
 * Two simple ways in: posts from your saved account (fetched automatically), or one post by link.
 * The account part uses the X API and is switched off for now (X_ACCOUNT_IMPORT_ENABLED).
 */
export function ImportX(props: Props) {
  const [account, setAccount] = useState(props.account);
  const [token, setToken] = useState(props.token);
  const apiConnected = token.source !== null;
  return (
    <div className="space-y-5">
      {X_ACCOUNT_IMPORT_ENABLED && <AccountCard account={account} onChange={setAccount} token={token} onToken={setToken} />}
      {X_ACCOUNT_IMPORT_ENABLED && account && apiConnected && <PostPicker key={`${account}-${token.last4}`} {...props} account={account} />}
      <SinglePost categories={props.categories} pickers={props.pickers} defaultCategoryId={props.defaultCategoryId} storePosts={props.storePosts} />
    </div>
  );
}

function AccountCard({ account, onChange, token, onToken }: { account: string; onChange: (h: string) => void; token: XTokenStatus; onToken: (t: XTokenStatus) => void }) {
  const [editing, setEditing] = useState(!account);
  const [value, setValue] = useState(account ? `https://x.com/${account}` : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const r = await saveXAccountAction(value).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Check your connection and try again." }));
      if (!r.ok) {
        setError(r.error);
        return;
      }
      setError(null);
      setEditing(false);
      onChange(r.handle);
    });

  return (
    <Panel title="Your X account" description="Posts from this account are loaded automatically every time you open this page.">
      {editing ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="flex flex-col gap-2 sm:flex-row"
        >
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="https://x.com/selflesscricket" aria-label="X account link" autoFocus />
          <Button type="submit" disabled={pending || !value.trim()}>{pending && <Loader2 className="h-4 w-4 animate-spin" />} Save account</Button>
          {account && <Button variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>}
        </form>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <a href={`https://x.com/${account}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 font-bold hover:bg-border">
            @{account} <ExternalLink className="h-3.5 w-3.5 text-subtle" />
          </a>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Change</Button>
        </div>
      )}
      {error && <p className="mt-2 text-sm font-medium text-danger">{error}</p>}
      <TokenField token={token} onToken={onToken} />
    </Panel>
  );
}

/** X API bearer token: checked with X, then stored encrypted on the server. Only the last 4 characters are ever shown. */
function TokenField({ token, onToken }: { token: XTokenStatus; onToken: (t: XTokenStatus) => void }) {
  const [editing, setEditing] = useState(token.source === null);
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      setError(null);
      setNotice(null);
      const r = await saveXTokenAction(value).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Try again." }));
      if (!r.ok) return setError(r.error);
      setValue("");
      setEditing(false);
      onToken(r.status);
      setNotice(r.warning ?? "Token saved and encrypted. Posts will now load automatically.");
    });
  const remove = async () => {
    if (!(await confirmDialog({ title: "Remove the saved X token?", message: "Posts will stop loading automatically.", confirmLabel: "Remove", danger: true }))) return;
    start(async () => {
      const r = await removeXTokenAction().catch(() => null);
      if (!r) return setError("Couldn't reach the server. Try again.");
      onToken(r.status);
      setEditing(r.status.source === null);
      setNotice(null);
    });
  };

  return (
    <div className="mt-5 border-t border-border pt-5">
      <div className="flex items-center gap-2">
        <KeyRound className="h-4 w-4 text-brand-text" />
        <h3 className="font-bold">X API token</h3>
        {token.source && <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-bold text-success">Connected</span>}
      </div>
      <p className="mt-1 text-sm text-muted">Needed to load your account&apos;s posts automatically. Adding single posts by link works without it.</p>

      {token.source && !editing ? (
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 font-mono text-sm">
            <Lock className="h-3.5 w-3.5 text-subtle" /> ••••••••{token.last4}
          </span>
          <span className="text-xs text-subtle">{token.source === "server" ? "Set on the server" : token.savedAt ? `Saved ${relativeTime(token.savedAt)}` : ""}</span>
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil className="h-3.5 w-3.5" /> Replace</Button>
          {token.source === "panel" && <Button variant="ghost" size="sm" onClick={remove} disabled={pending}>Remove</Button>}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="mt-3 flex flex-col gap-2 sm:flex-row"
        >
          <Input type="password" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Paste the Bearer Token (starts with AAAA…)" aria-label="X bearer token" autoComplete="off" spellCheck={false} />
          <Button type="submit" disabled={pending || !value.trim()}>{pending && <Loader2 className="h-4 w-4 animate-spin" />} Save token</Button>
          {token.source && <Button variant="ghost" onClick={() => (setEditing(false), setValue(""), setError(null))}>Cancel</Button>}
        </form>
      )}
      {error && <p className="mt-2 text-sm font-medium text-danger">{error}</p>}
      {notice && <p className="mt-2 text-sm font-medium text-success">{notice}</p>}

      <p className="mt-3 flex items-start gap-2 rounded-2xl bg-brand/5 p-3 text-xs text-muted ring-1 ring-brand/15">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" />
        <span>
          <strong className="text-fg">Your token is stored securely.</strong> It is encrypted (AES-256-GCM) on our server before it is saved, is never shown again or sent to anyone&apos;s browser, and is used only to read posts from X. Only the last 4 characters are displayed so you can recognise it.
        </span>
      </p>
      {!token.source && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-semibold text-brand-text">Where do I get the token?</summary>
          <ol className="mt-2 list-decimal space-y-0.5 pl-5 text-muted">
            <li>Go to <a href="https://console.x.com" target="_blank" rel="noopener noreferrer" className="font-bold underline">console.x.com</a> and sign in with your X account (accept the developer terms the first time).</li>
            <li>Open <strong>Apps</strong> in the left menu. If there is no app yet, create one (any name).</li>
            <li>Open the app and go to <strong>Keys and tokens</strong> (on some screens it is a key icon or a “Keys” tab).</li>
            <li>Under <strong>Bearer Token</strong>, press <strong>Generate</strong> (or Regenerate) and copy it. X shows it only once.</li>
            <li>Reading posts needs credits: add a card under <strong>Billing</strong> if X asks.</li>
            <li>Paste the token above and press Save token.</li>
          </ol>
        </details>
      )}
    </div>
  );
}

function PostPicker({ categories, pickers, defaultCategoryId, storePosts, checkedAt: initialChecked, moreOlder: initialOlder }: Props) {
  const [tab, setTab] = useState<"available" | "imported">("available");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Awaited<ReturnType<typeof listPostsAction>> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [categoryId, setCategoryId] = useState(defaultCategoryId || "");
  const [articleType, setArticleType] = useState<ArticleType>(() => typeFor(categories, defaultCategoryId));
  const [cover, setCover] = useState<PickedMedia | null>(null);
  const [details, setDetails] = useState<Details>(emptyDetails);
  const [checkedAt, setCheckedAt] = useState(initialChecked);
  const [moreOlder, setMoreOlder] = useState(initialOlder);
  const [syncing, setSyncing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [progress, setProgress] = useState<string | null>(null);

  const load = useCallback(async () => {
    const r = await listPostsAction({ q: q || undefined, status: tab, page }).catch(() => null);
    if (r) setData(r);
    else setMessage({ ok: false, text: "Couldn't load posts. Check your connection and press Check now." });
  }, [q, tab, page]);

  const sync = useCallback(
    async (force: boolean) => {
      setSyncing(true);
      const r = await syncAccountAction(force).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Check your connection and try again." }));
      setSyncing(false);
      if (!r.ok) {
        setMessage({ ok: false, text: r.error });
        void load();
        return;
      }
      setCheckedAt(r.checkedAt);
      setMoreOlder(r.moreOlder);
      if (!r.skipped) setMessage({ ok: true, text: r.newPosts ? `${r.newPosts} new post${r.newPosts === 1 ? "" : "s"} loaded.` : "You're up to date — no new posts." });
      void load();
    },
    [load],
  );

  // The list we already have shows immediately (the effect below); X is checked for new posts once on open.
  useEffect(() => {
    void sync(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on open
  }, []);
  useEffect(() => {
    const t = setTimeout(() => void load(), q ? 250 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  const older = async () => {
    setSyncing(true);
    const r = await loadOlderAction().catch(() => ({ ok: false as const, error: "Couldn't reach the server. Try again." }));
    setSyncing(false);
    if (!r.ok) {
      setMessage({ ok: false, text: r.error });
      return;
    }
    setMoreOlder(r.moreOlder);
    setMessage(r.error ? { ok: false, text: r.error } : { ok: true, text: r.added ? `${r.added} older posts loaded.` : "No more older posts." });
    void load();
  };

  const run = async (publish: boolean) => {
    if (publish && !categoryId) {
      setMessage({ ok: false, text: "Pick a category first." });
      return;
    }
    setBusy(true);
    setMessage(null);
    let done = 0;
    let failed = 0;
    let firstError = "";
    // Two at a time: copying photos and videos takes a few seconds per post, and each request must stay short.
    const BATCH = 2;
    for (let i = 0; i < selected.length; i += BATCH) {
      setProgress(`${publish ? "Publishing" : "Saving"} ${Math.min(i + BATCH, selected.length)} of ${selected.length}…`);
      const ids = selected.slice(i, i + BATCH);
      const res = await importPostsAction({ postIds: ids, articleType, categoryId: categoryId || null, coverMediaId: cover?.id ?? null, details: detailsPayload(details, articleType), publish }).catch(() => ({ ok: false as const, error: "Couldn't reach the server." }));
      if (!res.ok) {
        failed += ids.length;
        firstError ||= res.error;
      } else {
        done += res.results.filter((x) => x.status !== "failed").length;
        const bad = res.results.filter((x) => x.status === "failed");
        failed += bad.length;
        firstError ||= bad[0]?.message ?? "";
      }
    }
    setProgress(null);
    setBusy(false);
    setSelected([]);
    setMessage(
      failed
        ? { ok: false, text: `${done} done, ${failed} failed${firstError ? ` (${firstError})` : ""}. They are still in the list — select them and try again.` }
        : { ok: true, text: publish ? `${done} post${done === 1 ? "" : "s"} published to the website.` : `${done} saved as drafts. Find them under Articles.` },
    );
    void load();
  };

  const items = data?.items ?? [];
  const toggle = (id: string) => setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  return (
    <Panel
      title="Choose posts to publish"
      description={checkedAt ? `Checked ${relativeTime(checkedAt)}${storePosts ? "" : " · Embed-only mode"}` : "Checking X for posts…"}
      actions={
        <Button variant="ghost" size="sm" onClick={() => sync(true)} disabled={syncing}>
          <RefreshCw className={cn("h-3.5 w-3.5", syncing && "animate-spin")} /> <span className="hidden sm:inline">Check now</span>
        </Button>
      }
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="flex rounded-full bg-surface p-1">
          {(["available", "imported"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => (setTab(t), setPage(1), setSelected([]))}
              className={cn("h-9 flex-1 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition sm:flex-none", tab === t ? "bg-card shadow-sm" : "text-muted hover:text-fg")}
            >
              {t === "available" ? `New${data ? ` (${data.stats.available + data.stats.failed})` : ""}` : `Already posted${data ? ` (${data.stats.imported})` : ""}`}
            </button>
          ))}
        </div>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-subtle" />
          <Input value={q} onChange={(e) => (setQ(e.target.value), setPage(1))} placeholder="Search posts…" className="pl-10" aria-label="Search posts" />
        </div>
      </div>

      {message && <p className={cn("mt-3 rounded-2xl px-4 py-2.5 text-sm font-medium", message.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger")}>{message.text}</p>}

      <ul className="mt-4 space-y-2">
        {items.map((p) => (
          <PostCard key={p.id} post={p} selectable={tab === "available"} checked={selected.includes(p.id)} onToggle={() => toggle(p.id)} />
        ))}
        {data && !items.length && (
          <li className="rounded-2xl bg-surface py-10 text-center text-sm text-muted">
            {tab === "available" ? (syncing ? "Loading posts from X…" : "No new posts. Everything has been posted.") : "Nothing posted from X yet."}
          </li>
        )}
      </ul>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        {data && data.pages > 1 ? (
          <div className="flex items-center gap-2 text-sm text-muted">
            <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
            <span>{page} / {data.pages}</span>
            <Button size="sm" variant="secondary" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next</Button>
          </div>
        ) : (
          <span />
        )}
        {moreOlder && tab === "available" && <Button size="sm" variant="ghost" onClick={older} disabled={syncing}>Load older posts</Button>}
      </div>

      {/* Appears once posts are ticked: pick a category, then publish. */}
      {selected.length > 0 && (
        <div className="sticky bottom-20 z-10 mt-4 flex flex-col gap-2 rounded-3xl bg-ink p-3 text-white shadow-2xl sm:flex-row sm:flex-wrap sm:items-center lg:bottom-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected([])}
              disabled={busy}
              aria-label="Close and clear the selection"
              title="Close"
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
            <span className="text-sm font-bold">{progress ?? `${selected.length} selected`}</span>
          </div>
          <div className="flex flex-col gap-2 sm:ml-auto sm:flex-row">
            <TypeAndCategory dark categories={categories} type={articleType} categoryId={categoryId} onChange={(t, c) => (setArticleType(t), setCategoryId(c))} />
            <CoverPicker dark value={cover} onChange={setCover} />
          </div>
          <details className="w-full rounded-2xl bg-card p-3 text-fg sm:order-last sm:basis-full">
            <summary className="cursor-pointer text-sm font-bold">Details for these posts (optional): {articleType === "cricket" ? "players, teams" : "politicians, parties, region"}</summary>
            <div className="mt-3"><DetailsFields type={articleType} value={details} onChange={setDetails} pickers={pickers} /></div>
          </details>
          <div className="flex gap-2">
            <Button variant="glass" className="flex-1" onClick={() => run(false)} disabled={busy}>Save as drafts</Button>
            <Button className="flex-1" onClick={() => run(true)} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Publish</Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function PostCard({ post, selectable, checked, onToggle }: { post: StoredPost; selectable: boolean; checked: boolean; onToggle: () => void }) {
  const thumb = post.media.find((m) => m.url || m.previewUrl);
  const body = (
    <>
      {selectable && (
        <span className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md ring-2 transition", checked ? "bg-brand text-brand-fg ring-brand" : "ring-border")}>
          {checked && <Check className="h-3.5 w-3.5" />}
        </span>
      )}
      <span className="min-w-0 flex-1 text-left">
        <span className="line-clamp-3 text-sm break-words whitespace-pre-line">{post.text || "Embedded post"}</span>
        <span className="mt-1.5 flex flex-wrap items-center gap-x-3 text-xs text-muted">
          {post.posted_at && <span>{formatDate(post.posted_at)}</span>}
          {post.import_status === "imported" && post.article_id && (
            <Link href={`/sc-control/articles/${post.article_id}`} onClick={(e) => e.stopPropagation()} className="inline-flex items-center gap-1 font-semibold text-success hover:underline">
              <CheckCircle2 className="h-3 w-3" /> Posted — edit article
            </Link>
          )}
          {post.import_status === "failed" && <span className="text-danger">{post.error}</span>}
        </span>
      </span>
      {thumb && (
        // eslint-disable-next-line @next/next/no-img-element -- preview of the X post's image
        <img src={thumb.url ?? thumb.previewUrl ?? ""} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
      )}
    </>
  );
  return (
    <li>
      {selectable ? (
        <button type="button" onClick={onToggle} aria-pressed={checked} className={cn("flex w-full items-start gap-3 rounded-2xl p-3 ring-1 transition", checked ? "bg-brand/10 ring-2 ring-brand" : "bg-surface/60 ring-border hover:ring-fg/25")}>
          {body}
        </button>
      ) : (
        <div className="flex items-start gap-3 rounded-2xl bg-surface/60 p-3 ring-1 ring-border">{body}</div>
      )}
    </li>
  );
}

type Fetched = { post: StoredPost; existingArticleId: string | null };

function SinglePost({ categories, pickers, defaultCategoryId, storePosts }: { categories: Category[]; pickers: Pickers; defaultCategoryId: string; storePosts: boolean }) {
  const [url, setUrl] = useState("");
  const [result, setResult] = useState<Fetched | null>(null);
  const [categoryId, setCategoryId] = useState(defaultCategoryId || "");
  const [articleType, setArticleType] = useState<ArticleType>(() => typeFor(categories, defaultCategoryId));
  const [cover, setCover] = useState<PickedMedia | null>(null);
  const [details, setDetails] = useState<Details>(emptyDetails);
  const [created, setCreated] = useState<{ id: string; published: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const fetchIt = () =>
    start(async () => {
      setError(null);
      setResult(null);
      setCreated(null);
      const res = await fetchSinglePostAction(url).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Check your connection and try again." }));
      if (res.ok) setResult({ post: res.post, existingArticleId: res.existingArticleId });
      else setError(res.error);
    });
  const create = (publish: boolean) =>
    start(async () => {
      if (!result) return;
      setError(null);
      const res = await createArticleFromPostAction({ postId: result.post.id, publish, articleType, categoryId: categoryId || null, coverMediaId: cover?.id ?? null, details: detailsPayload(details, articleType) }).catch(() => ({ ok: false as const, error: "Couldn't reach the server. Check your connection and try again." }));
      if (res.ok) setCreated({ id: res.articleId, published: publish });
      else setError(res.error);
    });

  return (
    <Panel title="Add one post by link" description={storePosts ? "Paste any X post link to turn it into a story." : "Paste any X post link. It is embedded straight from X (photos and video play inside the embed); nothing is stored."}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          fetchIt();
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative min-w-0 flex-1">
          <Link2 className="pointer-events-none absolute top-3.5 left-3.5 h-4 w-4 text-subtle" />
          <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://x.com/username/status/1234567890" aria-label="X post link" className="pl-10" />
        </div>
        <Button type="submit" variant="secondary" disabled={pending || !url.trim()}>{pending && !result && <Loader2 className="h-4 w-4 animate-spin" />} Get post</Button>
      </form>
      {error && <p className="mt-3 text-sm font-medium text-danger">{error}</p>}
      {result && (
        <div className="mt-4 space-y-4 rounded-2xl bg-surface/60 p-4 ring-1 ring-border">
          <p className="text-sm font-bold">
            @{result.post.author_handle} {result.post.posted_at && <span className="font-normal text-muted">· {formatDate(result.post.posted_at)}</span>}
          </p>
          <p className="text-sm break-words whitespace-pre-line">{result.post.text}</p>
          {result.existingArticleId || created ? (
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-success/10 p-3 text-sm">
              <CheckCircle2 className="h-5 w-5 text-success" />
              <span className="font-semibold">{created ? (created.published ? "Published to the website." : "Saved as a draft.") : "This post is already on the website."}</span>
              <span className="ml-auto flex gap-4">
                <Link href="/sc-control/articles" className="font-bold text-brand-text hover:underline">See in Articles</Link>
                <Link href={`/sc-control/articles/${created?.id ?? result.existingArticleId}`} className="font-bold text-brand-text hover:underline">Edit story</Link>
              </span>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                <TypeAndCategory categories={categories} type={articleType} categoryId={categoryId} onChange={(t, c) => (setArticleType(t), setCategoryId(c))} />
                <CoverPicker value={cover} onChange={setCover} />
              </div>
              <DetailsFields type={articleType} value={details} onChange={setDetails} pickers={pickers} />
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button variant="secondary" onClick={() => create(false)} disabled={pending}>Save as draft</Button>
                <Button onClick={() => create(true)} disabled={pending || !categoryId}>{pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Publish</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}

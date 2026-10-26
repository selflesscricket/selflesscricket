"use client";

import { ExternalLink, Eye, Heart, MessageCircle, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { Button, ButtonLink } from "@/components/ui/button";
import { bulkArticlesAction } from "@/features/articles/actions";
import type { AdminArticleRow } from "@/features/articles/admin-queries";
import { formatDate, formatDateTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

const ACTIONS = {
  publish: { label: "Publish", confirm: "Publish the selected articles? They will appear on the website." },
  unpublish: { label: "Unpublish", confirm: "Take the selected articles off the website?" },
  delete: { label: "Delete", confirm: "Permanently delete the selected articles, with their likes and comments? This cannot be undone." },
} as const;

const isLive = (r: AdminArticleRow) => (r.status === "published" || r.status === "scheduled") && !!r.published_at && new Date(r.published_at) <= new Date();

export function ArticleTable({ rows }: { rows: AdminArticleRow[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const all = rows.length > 0 && selected.length === rows.length;

  const run = async (ids: string[], action: keyof typeof ACTIONS, confirmText: string) => {
    const [title, ...rest] = confirmText.split("\n\n");
    if (!(await confirmDialog({ title, message: rest.join(" "), confirmLabel: ACTIONS[action].label, danger: action === "delete" }))) return;
    start(async () => {
      const r = await bulkArticlesAction({ ids, action });
      setNotice(r.ok ? (r.notice ?? null) : (r.error ?? "Something went wrong."));
      if (r.ok) {
        setSelected((s) => s.filter((x) => !ids.includes(x)));
        router.refresh();
      }
    });
  };

  if (!rows.length) {
    return <div className="rounded-3xl border-2 border-dashed border-border bg-card py-16 text-center text-muted">No articles match. Try different filters.</div>;
  }

  return (
    <div className="rounded-3xl bg-card shadow-card ring-1 ring-border/60">
      <div className="flex min-h-12 flex-wrap items-center gap-2 border-b border-border px-4 py-2">
        <label className="inline-flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={all} onChange={() => setSelected(all ? [] : rows.map((r) => r.id))} className="h-4 w-4 accent-[var(--brand)]" />
          {selected.length ? `${selected.length} selected` : "Select all"}
        </label>
        {selected.length > 0 && (
          <div className="ml-auto flex flex-wrap gap-1.5">
            {(Object.keys(ACTIONS) as (keyof typeof ACTIONS)[]).map((a) => (
              <Button key={a} size="sm" variant={a === "delete" ? "danger" : "secondary"} disabled={pending} onClick={() => run(selected, a, `${ACTIONS[a].confirm}\n\n${selected.length} selected.`)}>
                {ACTIONS[a].label}
              </Button>
            ))}
          </div>
        )}
      </div>
      {notice && <p className="border-b border-border bg-warning/10 px-4 py-2 text-sm">{notice}</p>}
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <input
                type="checkbox"
                aria-label={`Select ${r.title}`}
                checked={selected.includes(r.id)}
                onChange={(e) => setSelected((s) => (e.target.checked ? [...s, r.id] : s.filter((x) => x !== r.id)))}
                className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]"
              />
              <div className="min-w-0 flex-1">
                <Link href={`/sc-control/articles/${r.id}`} className="line-clamp-2 font-semibold leading-snug hover:text-brand-text">{r.title}</Link>
                <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <StatusBadge status={r.status} publishedAt={r.published_at} />
                  {r.article_type === "politics" && <span className="rounded-full bg-brand/12 px-2 py-0.5 font-bold text-brand-text">Politics</span>}
                  {r.category ? <span>{r.category.name}</span> : <span className="font-semibold text-warning">No category</span>}
                  <span>
                    {!r.published_at
                      ? "Not published"
                      : r.status === "scheduled" && !isLive(r)
                        ? `Goes live ${formatDateTime(r.published_at)} IST`
                        : formatDate(r.published_at)}
                  </span>
                  <span className="inline-flex items-center gap-1"><Eye className="h-3 w-3" />{r.total_views}</span>
                  <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3" />{r.like_count}</span>
                  <span className="inline-flex items-center gap-1"><MessageCircle className="h-3 w-3" />{r.comment_count}</span>
                </p>
              </div>
            </div>
            {/* Per-story actions, always visible. */}
            <div className="flex shrink-0 gap-1.5 pl-7 sm:pl-0">
              <ButtonLink href={`/sc-control/articles/${r.id}`} size="sm" variant="secondary"><Pencil className="h-3.5 w-3.5" /> Edit</ButtonLink>
              {isLive(r) ? (
                <ButtonLink href={`/posts/${r.slug}`} target="_blank" size="sm" variant="ghost"><ExternalLink className="h-3.5 w-3.5" /> View</ButtonLink>
              ) : (
                <ButtonLink href={`/sc-control/preview/${r.id}`} target="_blank" size="sm" variant="ghost"><Eye className="h-3.5 w-3.5" /> Preview</ButtonLink>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="text-danger hover:bg-danger/10"
                disabled={pending}
                aria-label={`Delete ${r.title}`}
                onClick={() => run([r.id], "delete", `Delete “${r.title}” permanently, with its likes and comments? This cannot be undone.`)}
              >
                <Trash2 className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Delete</span>
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

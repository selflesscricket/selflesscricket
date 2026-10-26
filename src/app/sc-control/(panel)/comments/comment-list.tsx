"use client";

import { Flag } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { StatusBadge } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { moderateCommentsAction } from "@/features/comments/actions";
import { formatDateTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

export type ModComment = {
  id: string;
  display_name: string;
  email: string | null;
  body: string;
  status: string;
  report_count: number;
  created_at: string;
  moderated_at: string | null;
  article: { id: string; title: string; slug: string } | null;
  reports: { reason: string | null; created_at: string; resolved_at: string | null }[];
};

type Action = "approve" | "reject" | "hide" | "delete" | "dismiss_reports";
const LABELS: Record<Action, string> = { approve: "Approve", reject: "Reject", hide: "Hide", delete: "Delete", dismiss_reports: "Dismiss reports" };

export function CommentList({ comments, tab }: { comments: ModComment[]; tab: string }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string[]>([]);
  const [pending, start] = useTransition();

  const actionsFor = (status: string): Action[] => {
    if (tab === "reported") return ["hide", "dismiss_reports", "delete"];
    if (status === "pending") return ["approve", "reject", "delete"];
    if (status === "approved") return ["hide", "delete"];
    return ["approve", "delete"];
  };

  const run = async (ids: string[], action: Action) => {
    if (action === "delete" && !(await confirmDialog({ title: `Delete ${ids.length} comment${ids.length === 1 ? "" : "s"}?`, message: "This cannot be undone.", confirmLabel: "Delete", danger: true }))) return;
    start(async () => {
      await moderateCommentsAction({ ids, action });
      setSelected([]);
      router.refresh();
    });
  };

  if (!comments.length) return <div className="rounded-3xl border-2 border-dashed border-border bg-card py-16 text-center text-muted">Nothing here. You&apos;re all caught up.</div>;

  // "All comments" mixes statuses, so its bulk action is delete; per-comment buttons still follow each status.
  const bulk: Action[] = tab === "all" ? ["delete"] : actionsFor(comments[0].status);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--brand)]"
            checked={selected.length === comments.length}
            onChange={() => setSelected(selected.length === comments.length ? [] : comments.map((c) => c.id))}
          />
          Select all
        </label>
        {selected.length > 0 && bulk.map((a) => (
          <Button key={a} size="sm" variant={a === "delete" ? "danger" : a === "approve" ? "primary" : "secondary"} disabled={pending} onClick={() => run(selected, a)}>
            {LABELS[a]} ({selected.length})
          </Button>
        ))}
      </div>
      <ul className="space-y-3">
        {comments.map((c) => (
          <li key={c.id} className="rounded-3xl bg-card shadow-card ring-1 ring-border/60 p-4">
            <div className="flex gap-3">
              <input
                type="checkbox"
                aria-label="Select comment"
                className="mt-1 h-4 w-4 accent-[var(--brand)]"
                checked={selected.includes(c.id)}
                onChange={(e) => setSelected((s) => (e.target.checked ? [...s, c.id] : s.filter((x) => x !== c.id)))}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{c.display_name}</span>
                  {c.email && <span className="text-muted">{c.email}</span>}
                  <StatusBadge status={c.status} />
                  {c.report_count > 0 && <span className="inline-flex items-center gap-1 text-xs text-danger"><Flag className="h-3 w-3" /> {c.report_count} report{c.report_count === 1 ? "" : "s"}</span>}
                </div>
                <p className="mt-2 break-words whitespace-pre-line">{c.body}</p>
                {c.reports.some((r) => !r.resolved_at && r.reason) && (
                  <ul className="mt-2 space-y-1 text-xs text-muted">
                    {c.reports.filter((r) => !r.resolved_at && r.reason).map((r, i) => <li key={i}>Reason: “{r.reason}”</li>)}
                  </ul>
                )}
                <p className="mt-2 text-xs text-subtle">
                  {formatDateTime(c.created_at)}
                  {c.article && (
                    <>
                      {" "}on <a href={`/posts/${c.article.slug}`} target="_blank" className="font-semibold text-brand-text hover:underline">{c.article.title}</a>
                      {" · "}<Link href={`/sc-control/articles/${c.article.id}`} className="hover:text-fg hover:underline">edit post</Link>
                    </>
                  )}
                  {c.moderated_at && <> · moderated {formatDateTime(c.moderated_at)}</>}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {actionsFor(c.status).map((a) => (
                    <Button key={a} size="sm" variant={a === "delete" ? "ghost" : a === "approve" ? "primary" : "secondary"} disabled={pending} onClick={() => run([c.id], a)} className={a === "delete" ? "text-danger" : ""}>
                      {LABELS[a]}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

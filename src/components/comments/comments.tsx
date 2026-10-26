"use client";

import { Clock, Flag, Loader2, MessageCircle, Send } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/field";
import type { PublicComment } from "@/features/comments/queries";
import { cn, relativeTime } from "@/lib/utils";
import { confirmDialog } from "@/components/ui/confirm";

type Shown = PublicComment & { pending?: boolean; sending?: boolean };
const storeKey = (articleId: string) => `sc-my-comments:${articleId}`;

/**
 * Comment list + form. A reader's own comment is added to the list instantly. If moderation is on it is
 * marked "Awaiting approval" and remembered in this browser, so it stays visible to its writer on reload.
 */
export function Comments({ articleId, enabled, comments: initial }: { articleId: string; enabled: boolean; comments: PublicComment[] }) {
  const [mine, setMine] = useState<Shown[]>([]);
  // The page may come from a cache; the live list replaces it as soon as it loads.
  const [comments, setComments] = useState(initial);
  useEffect(() => {
    fetch(`/api/comments?articleId=${articleId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { comments?: PublicComment[] } | null) => d?.comments && setComments(d.comments))
      .catch(() => {});
  }, [articleId]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey(articleId)) ?? "[]") as Shown[];
      // Drop ones that are now approved (they are in the server list) or older than a week.
      const live = saved.filter((c) => !comments.some((s) => s.id === c.id) && Date.now() - new Date(c.created_at).getTime() < 7 * 86_400_000);
      setMine(live);
      localStorage.setItem(storeKey(articleId), JSON.stringify(live));
    } catch {}
  }, [articleId, comments]);

  const persist = (list: Shown[]) => {
    try {
      localStorage.setItem(storeKey(articleId), JSON.stringify(list.filter((x) => x.pending && !x.sending)));
    } catch {}
  };
  // Optimistic: shown immediately, then replaced by the saved comment (or removed if saving failed).
  const add = (c: Shown) => setMine((m) => [...m, c]);
  const confirm = (tempId: string, saved: Shown) => {
    setMine((m) => {
      const next = m.map((x) => (x.id === tempId ? saved : x));
      persist(next);
      return next;
    });
    // A published comment updates the count on the floating bar straight away.
    if (!saved.pending) window.dispatchEvent(new CustomEvent("sc:comments", { detail: comments.length + mine.filter((x) => !x.pending && x.id !== tempId).length + 1 }));
  };
  const drop = (tempId: string) => setMine((m) => m.filter((x) => x.id !== tempId));

  const all: Shown[] = [...comments, ...mine];
  return (
    <section id="comments" className="mt-14 scroll-mt-24" aria-labelledby="comments-title">
      <h2 id="comments-title" className="flex items-center gap-2.5 font-display text-2xl font-extrabold tracking-tight">
        <MessageCircle className="h-6 w-6 text-brand-text" /> Comments
        {comments.length > 0 && <span className="rounded-full bg-surface px-2.5 py-0.5 text-sm text-muted">{comments.length}</span>}
      </h2>

      {enabled ? <CommentForm articleId={articleId} onAdd={add} onConfirm={confirm} onFail={drop} /> : <p className="mt-4 rounded-2xl bg-surface p-4 text-sm text-muted">Comments are closed for this story.</p>}

      {all.length > 0 ? (
        <ol className="mt-6 space-y-3">
          {all.map((c) => (
            <li key={c.id} className={cn("rounded-2xl bg-card p-4 ring-1 ring-border/70 animate-pop", c.pending && "ring-2 ring-brand/30")}>
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand/15 font-display text-sm font-extrabold text-brand-text uppercase">
                  {c.display_name.slice(0, 1)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{c.display_name}</p>
                  <time dateTime={c.created_at} className="text-xs text-subtle">{relativeTime(c.created_at)}</time>
                </div>
                {c.sending ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface px-2.5 py-1 text-[0.75rem] font-bold text-muted">
                    <Loader2 className="h-3 w-3 animate-spin" /> Posting
                  </span>
                ) : c.pending ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-warning/14 px-2.5 py-1 text-[0.75rem] font-bold text-warning">
                    <Clock className="h-3 w-3" /> Awaiting approval
                  </span>
                ) : (
                  <ReportButton commentId={c.id} />
                )}
              </div>
              {/* Rendered as text: React escapes it, so no HTML from readers reaches the page. */}
              <p className="mt-3 text-[0.95rem] leading-relaxed break-words whitespace-pre-line">{c.body}</p>
            </li>
          ))}
        </ol>
      ) : (
        enabled && <p className="mt-6 text-center text-sm text-muted">No comments yet — be the first.</p>
      )}
    </section>
  );
}

function CommentForm({
  articleId,
  onAdd,
  onConfirm,
  onFail,
}: {
  articleId: string;
  onAdd: (c: Shown) => void;
  onConfirm: (tempId: string, saved: Shown) => void;
  onFail: (tempId: string) => void;
}) {
  const [renderedAt] = useState(() => Date.now());
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [email, setEmail] = useState("");
  const [showEmail, setShowEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      setName(localStorage.getItem("sc-comment-name") ?? "");
    } catch {}
  }, []);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const website = (new FormData(e.currentTarget).get("website") as string) ?? "";
    setSending(true);
    setError(null);
    setNotice(null);
    const tempId = `temp-${Date.now()}`;
    const text = body;
    onAdd({ id: tempId, display_name: name.trim(), body: text.trim(), created_at: new Date().toISOString(), pending: true, sending: true });
    setBody("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ articleId, name, email, body: text, website, renderedAt }),
      });
      const d = (await res.json()) as { error?: string; fields?: Record<string, string>; comment?: PublicComment & { status: string } };
      if (!res.ok || !d.comment) {
        onFail(tempId);
        setBody(text);
        setError(d.fields ? Object.values(d.fields)[0] : (d.error ?? "Could not post your comment."));
        return;
      }
      const pending = d.comment.status !== "approved";
      onConfirm(tempId, { ...d.comment, pending });
      setNotice(pending ? "Posted! Your comment will be visible to everyone once it's approved." : "Posted!");
      try {
        localStorage.setItem("sc-comment-name", name);
      } catch {}
    } catch {
      onFail(tempId);
      setBody(text);
      setError("Network problem. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-5 space-y-3 rounded-3xl bg-card p-4 shadow-card ring-1 ring-border/60 sm:p-5" noValidate>
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder="Share your take…" maxLength={2000} rows={3} aria-label="Your comment" required className="resize-none border-0 bg-surface shadow-none hover:border-0 focus:border-0 focus:bg-surface" />
      <div className="flex flex-col gap-3 sm:flex-row">
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} autoComplete="name" aria-label="Your name" required className="border-0 bg-surface shadow-none sm:max-w-[220px]" />
        {showEmail ? (
          <Input value={email} onChange={(e) => setEmail(e.target.value)} type="email" placeholder="Email (optional, never shown)" maxLength={254} autoComplete="email" aria-label="Email (optional)" className="border-0 bg-surface shadow-none" />
        ) : (
          <button type="button" onClick={() => setShowEmail(true)} className="text-left text-xs font-semibold text-muted hover:text-fg sm:self-center">
            + Add email (optional, never shown)
          </button>
        )}
        <Button type="submit" disabled={sending || !name.trim() || body.trim().length < 2} className="sm:ml-auto">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} Post
        </Button>
      </div>
      {/* Honeypot: hidden from people, often filled by bots. */}
      <div className="hidden" aria-hidden>
        <input name="website" tabIndex={-1} autoComplete="off" />
      </div>
      {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
      {notice && <p className="text-sm font-medium text-success" role="status">{notice}</p>}
      <p className="text-xs text-subtle">No account needed. Keep it friendly — every fanbase is welcome.</p>
    </form>
  );
}

function ReportButton({ commentId }: { commentId: string }) {
  const [state, setState] = useState<"idle" | "sent">("idle");
  if (state === "sent") return <span className="text-[0.75rem] text-subtle">Reported</span>;
  return (
    <button
      type="button"
      aria-label="Report comment"
      title="Report"
      onClick={async () => {
        if (!(await confirmDialog({ title: "Report this comment?", message: "The moderators will review it.", confirmLabel: "Report", danger: true }))) return;
        const res = await fetch("/api/comments/report", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ commentId }) }).catch(() => null);
        if (res?.ok) setState("sent");
      }}
      className="rounded-full p-2 text-subtle hover:bg-surface hover:text-danger"
    >
      <Flag className="h-3.5 w-3.5" />
    </button>
  );
}

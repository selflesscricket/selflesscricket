"use client";

import { Check, Heart, Link2, MessageCircle, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { FacebookIcon, WhatsAppIcon, XIcon } from "@/components/branding/social-icons";
import { Portal } from "@/components/layout/portal";
import { cn } from "@/lib/utils";

type LikeState = { liked: boolean; count: number; comments?: number };

/**
 * Like button state. Every tap counts instantly (no waiting for the server, no ignored taps). Taps are sent after a
 * short pause, only the latest wish is sent, and answers that arrive late (or before the reader's own taps) are
 * ignored, so the heart never flips back on its own. Counts come live from the server, not from the cached page.
 */
function useLike(articleId: string, initialCount: number, initialComments: number) {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [comments, setComments] = useState(initialComments);
  const touched = useRef(false);
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const server = useRef<boolean | null>(null); // what the server last confirmed

  useEffect(() => {
    fetch(`/api/engagement/like?articleId=${articleId}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: LikeState | null) => {
        if (!d) return;
        if (typeof d.comments === "number") setComments(d.comments);
        server.current = d.liked;
        if (touched.current) return; // the reader already tapped; their tap wins
        setLiked(d.liked);
        setCount(d.count);
      })
      .catch(() => {});
    const onComments = (e: Event) => setComments((e as CustomEvent<number>).detail);
    window.addEventListener("sc:comments", onComments);
    return () => window.removeEventListener("sc:comments", onComments);
  }, [articleId]);

  const toggle = () => {
    touched.current = true;
    const next = !liked;
    setLiked(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      if (server.current === next) return; // already what the server has
      const mine = ++seq.current;
      try {
        const res = await fetch("/api/engagement/like", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ articleId, like: next }) });
        const d = (await res.json()) as Partial<LikeState>;
        if (!res.ok) throw new Error();
        server.current = Boolean(d.liked);
        if (mine !== seq.current) return; // a newer tap is on its way
        setLiked(Boolean(d.liked));
        if (typeof d.count === "number") setCount(d.count);
      } catch {
        if (mine !== seq.current) return;
        setLiked(!next);
        setCount((c) => Math.max(0, c + (next ? -1 : 1)));
      }
    }, 350);
  };
  return { liked, count, comments, toggle };
}

/** Floating action pill: like, jump to comments, share. Sits above the mobile tab bar. */
export function ArticleActions({ articleId, likeCount, commentCount, url, title }: { articleId: string; likeCount: number; commentCount: number; url: string; title: string }) {
  const { liked, count, comments, toggle } = useLike(articleId, likeCount, commentCount);
  const [sheet, setSheet] = useState(false);
  const [pop, setPop] = useState(false);

  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch {
        /* cancelled: fall through to the sheet */
      }
    }
    setSheet(true);
  };

  return (
    <>
      {/* Steps aside while a video plays (html[data-video-playing]), so it never covers the player's controls. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex transform-gpu justify-center px-4 transition duration-300 [backface-visibility:hidden] lg:bottom-6 [html[data-video-playing]_&]:translate-y-24 [html[data-video-playing]_&]:opacity-0">
        <div className="pointer-events-auto flex [html[data-video-playing]_&]:pointer-events-none items-center gap-1 rounded-full bg-ink p-1.5 text-white shadow-2xl ring-1 ring-white/10">
          <button
            type="button"
            onClick={() => {
              if (!liked) {
                setPop(true);
                setTimeout(() => setPop(false), 400);
              }
              toggle();
            }}
            aria-pressed={liked}
            aria-label={liked ? "Unlike" : "Like"}
            className={cn("inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold transition", liked ? "bg-brand text-brand-fg" : "hover:bg-white/10")}
          >
            <Heart className={cn("h-[18px] w-[18px] transition", liked && "fill-current", pop && "scale-125")} />
            <span className="tabular-nums">{count}</span>
          </button>
          <a href="#comments" className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold hover:bg-white/10" aria-label="Comments">
            <MessageCircle className="h-[18px] w-[18px]" /> <span className="tabular-nums">{comments}</span>
          </a>
          <button type="button" onClick={share} className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-bold hover:bg-white/10" aria-label="Share">
            <Share2 className="h-[18px] w-[18px]" /> <span className="hidden sm:inline">Share</span>
          </button>
        </div>
      </div>
      {sheet && <ShareSheet url={url} title={title} onClose={() => setSheet(false)} />}
    </>
  );
}

/**
 * Copies without any dialog. The Clipboard API needs https, so on plain http (e.g. testing on a phone over
 * Wi-Fi) it falls back to selecting a hidden text box and copying that.
 */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through to the fallback */
  }
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px";
  document.body.appendChild(box);
  box.select();
  box.setSelectionRange(0, text.length);
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch {
    ok = false;
  }
  box.remove();
  return ok;
}

/** Small confirmation that fades away on its own. */
function Toast({ text }: { text: string }) {
  return (
    <Portal>
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-[70] flex justify-center px-4">
        <span className="inline-flex animate-pop items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-white shadow-2xl ring-1 ring-white/10">
          <Check className="h-4 w-4 text-success" /> {text}
        </span>
      </div>
    </Portal>
  );
}

export function ShareButtons({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(title);
  const links = [
    { label: "WhatsApp", href: `https://wa.me/?text=${t}%20${u}`, Icon: WhatsAppIcon, cls: "hover:bg-[#25d366] hover:text-white" },
    { label: "X", href: `https://x.com/intent/post?text=${t}&url=${u}`, Icon: XIcon, cls: "hover:bg-black hover:text-white" },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, Icon: FacebookIcon, cls: "hover:bg-[#1877f2] hover:text-white" },
  ];
  const copy = async () => {
    if (!(await copyText(url))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(({ label, href, Icon, cls }) => (
        <a key={label} href={href} target="_blank" rel="noopener noreferrer" className={cn("inline-flex h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold transition", cls)}>
          <Icon className="h-4 w-4" /> {label}
        </a>
      ))}
      <button type="button" onClick={copy} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-surface px-4 text-sm font-bold transition hover:bg-brand hover:text-brand-fg">
        {copied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />} {copied ? "Copied!" : "Copy link"}
      </button>
      {copied && <Toast text="Link copied" />}
    </div>
  );
}

function ShareSheet({ url, title, onClose }: { url: string; title: string; onClose: () => void }) {
  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label="Share">
        <button type="button" className="absolute inset-0 bg-black/50 backdrop-blur-sm" aria-label="Close" onClick={onClose} />
        <div className="relative w-full max-w-md animate-pop rounded-t-3xl bg-card p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-lg font-extrabold">Share this story</p>
            <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-surface" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
          <ShareButtons url={url} title={title} />
        </div>
      </div>
    </Portal>
  );
}

"use client";

import { Maximize, Minimize, Pause, Play, RotateCcw, RotateCw, Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const CLOUDINARY_VIDEO = /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/video\/upload\//i;

function fmt(s: number) {
  if (!Number.isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60).toString().padStart(2, "0");
  return h ? `${h}:${m.toString().padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** Article video player: play/pause, ±10 s, seekable progress with time left, mute and fullscreen. Clicking the picture does not pause. */
export function VideoPlayer({ src, poster }: { src: string; poster?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [buffered, setBuffered] = useState(0);
  const [muted, setMuted] = useState(false);
  const [full, setFull] = useState(false);
  const [idle, setIdle] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // True when the latest press was a touch on hidden controls: that tap only reveals them (like other video players).
  const revealOnly = useRef(false);

  useEffect(() => {
    // Metadata can load before hydration, in which case onLoadedMetadata never reaches React.
    const v = video.current;
    if (v && v.readyState >= 1) setDuration(v.duration);
    const onFs =() => setFull(document.fullscreenElement === wrap.current);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  const poke = () => {
    setIdle(false);
    clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), 3000);
  };

  const toggle = () => {
    const v = video.current;
    if (!v) return;
    if (v.paused) void v.play();
    else v.pause();
    poke();
  };
  const skip = (by: number) => {
    const v = video.current;
    if (!v) return;
    v.currentTime = Math.min(Math.max(0, v.currentTime + by), v.duration || 0);
    setTime(v.currentTime);
    poke();
  };
  const fullscreen = () => {
    const el = wrap.current;
    const v = video.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (document.fullscreenElement) void document.exitFullscreen();
    else if (el?.requestFullscreen) void el.requestFullscreen();
    else v?.webkitEnterFullscreen?.(); // iPhone Safari only allows fullscreen on the video itself
  };
  const fraction = (clientX: number) => {
    const r = bar.current!.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientX - r.left) / r.width));
  };
  const seekTo = (e: PointerEvent<HTMLDivElement>) => {
    const v = video.current;
    if (!v || !duration) return;
    v.currentTime = fraction(e.clientX) * duration;
    setTime(v.currentTime);
  };
  const onKey = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    const map: Record<string, () => void> = {
      " ": toggle, k: toggle, arrowleft: () => skip(-10), j: () => skip(-10), arrowright: () => skip(10), l: () => skip(10),
      f: fullscreen, m: () => video.current && (video.current.muted = !video.current.muted),
    };
    if (map[k]) {
      e.preventDefault();
      map[k]();
    }
  };

  // Tells floating page elements (the like/share pill) to step aside while this video plays.
  useEffect(() => {
    if (!playing) return;
    const el = document.documentElement;
    el.dataset.videoPlaying = String(Number(el.dataset.videoPlaying ?? 0) + 1);
    return () => {
      const n = Number(el.dataset.videoPlaying ?? 1) - 1;
      if (n > 0) el.dataset.videoPlaying = String(n);
      else delete el.dataset.videoPlaying;
    };
  }, [playing]);

  const pct = duration ? (time / duration) * 100 : 0;
  const showControls = !playing || !idle || hover !== null;

  return (
    <div
      ref={wrap}
      tabIndex={0}
      onKeyDown={onKey}
      onPointerDownCapture={(e) => {
        revealOnly.current = started && !showControls && e.pointerType !== "mouse";
        poke();
      }}
      onPointerMove={(e) => e.pointerType === "mouse" && poke()}
      // Touch browsers report a "leave" after every tap; only a mouse really leaving should hide the controls.
      onPointerLeave={(e) => e.pointerType === "mouse" && playing && setIdle(true)}
      className={cn("group/vp relative my-[1.4em] overflow-hidden rounded-2xl bg-black outline-none ring-brand focus-visible:ring-2", full ? "flex items-center rounded-none" : "", playing && idle && hover === null && "cursor-none")}
      aria-label="Video player"
      role="region"
    >
      <video
        ref={video}
        src={src}
        poster={poster}
        playsInline
        preload="metadata"
        // Clicking the picture only shows the controls; playback changes only with the play/pause button.
        onClick={poke}
        onPlay={() => (setPlaying(true), setStarted(true), poke())}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
        onProgress={(e) => {
          const b = e.currentTarget.buffered;
          if (b.length && duration) setBuffered((b.end(b.length - 1) / duration) * 100);
        }}
        className={cn("block w-full", full ? "max-h-screen" : "max-h-[78vh]")}
      />

      {!started && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-black/25">
          <button type="button" onClick={toggle} aria-label="Play video" className="pointer-events-auto grid h-16 w-16 cursor-pointer place-items-center rounded-full bg-brand text-brand-fg shadow-xl transition hover:scale-105 active:scale-95 sm:h-20 sm:w-20">
            <Play className="ml-1 h-7 w-7 fill-current sm:h-9 sm:w-9" />
          </button>
        </div>
      )}

      <div className={cn("absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pb-2 pt-10 text-white transition-opacity duration-300 sm:px-4", !started ? "pointer-events-none opacity-0" : showControls ? "opacity-100" : "opacity-0")}
        // Hidden controls still work with a mouse (one click acts); on touch, the first tap only reveals them.
        onClickCapture={(e) => {
          if (revealOnly.current) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        <div
          ref={bar}
          role="slider"
          tabIndex={-1}
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={Math.round(duration)}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${fmt(time)} of ${fmt(duration)}`}
          className="group/bar relative flex h-4 cursor-pointer items-center"
          onPointerDown={(e) => !revealOnly.current && (e.currentTarget.setPointerCapture(e.pointerId), seekTo(e))}
          onPointerMove={(e) => (setHover(fraction(e.clientX)), e.buttons === 1 && seekTo(e))}
          onPointerLeave={() => setHover(null)}
        >
          <div className="relative h-1 w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover/bar:h-1.5">
            <div className="absolute inset-y-0 left-0 bg-white/40" style={{ width: `${buffered}%` }} />
            <div className="absolute inset-y-0 left-0 bg-brand" style={{ width: `${pct}%` }} />
          </div>
          <span className="pointer-events-none absolute h-3.5 w-3.5 -translate-x-1/2 scale-0 rounded-full bg-brand shadow transition group-hover/bar:scale-100" style={{ left: `${pct}%` }} />
          {hover !== null && duration > 0 && (
            <span className="pointer-events-none absolute -top-7 -translate-x-1/2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums" style={{ left: `${hover * 100}%` }}>
              {fmt(hover * duration)}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-center gap-1 sm:gap-2">
          <Ctl label={playing ? "Pause" : "Play"} onClick={toggle}>{playing ? <Pause className="fill-current" /> : <Play className="fill-current" />}</Ctl>
          <Ctl label="Back 10 seconds" onClick={() => skip(-10)}>
            <RotateCcw />
            <span className="absolute text-[8px] font-black">10</span>
          </Ctl>
          <Ctl label="Forward 10 seconds" onClick={() => skip(10)}>
            <RotateCw />
            <span className="absolute text-[8px] font-black">10</span>
          </Ctl>
          <Ctl label={muted ? "Unmute" : "Mute"} onClick={() => video.current && (video.current.muted = !video.current.muted)}>{muted ? <VolumeX /> : <Volume2 />}</Ctl>
          <span className="ml-1 text-xs font-semibold tabular-nums sm:text-sm">
            {fmt(time)} <span className="text-white/60">/ {fmt(duration)}</span>
          </span>
          <span className="ml-auto text-xs font-semibold tabular-nums text-white/80 sm:text-sm" aria-label="Time left">-{fmt(duration - time)}</span>
          <Ctl label={full ? "Exit full screen" : "Full screen"} onClick={fullscreen}>{full ? <Minimize /> : <Maximize />}</Ctl>
        </div>
      </div>
    </div>
  );
}

function Ctl({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="relative grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-full transition hover:bg-white/15 active:scale-95 [&_svg]:h-[18px] [&_svg]:w-[18px]"
    >
      {children}
    </button>
  );
}

/** Mounts the player into every <div data-video> in the article body. */
export function ArticleVideos() {
  const [nodes, setNodes] = useState<{ el: HTMLElement; src: string; poster?: string; loop: boolean }[]>([]);
  useEffect(() => {
    const found = Array.from(document.querySelectorAll<HTMLElement>("[data-video]"))
      .map((el) => ({ el, src: el.dataset.video ?? "", poster: el.dataset.poster, loop: el.dataset.loop === "1" }))
      .filter((n) => CLOUDINARY_VIDEO.test(n.src))
      .map((n) => ({ ...n, poster: n.poster && /^https:\/\/res\.cloudinary\.com\//.test(n.poster) ? n.poster : undefined }));
    found.forEach((n) => n.el.replaceChildren());
    setNodes(found);
  }, []);
  return (
    <>
      {nodes.map((n, i) =>
        createPortal(
          n.loop ? (
            <video src={n.src} poster={n.poster} autoPlay muted loop playsInline preload="metadata" aria-label="Animated image" className="my-[1.4em] block max-h-[78vh] w-full rounded-2xl bg-black" />
          ) : (
            <VideoPlayer src={n.src} poster={n.poster} />
          ),
          n.el,
          String(i),
        ),
      )}
    </>
  );
}

import { cn } from "@/lib/utils";

/**
 * The original Selfless Cricket "SC" badge. The artwork (public/brand/sc-mark.png) is white with the
 * letters cut out, so the badge background — the admin-selected brand color — shows through the
 * background and the letters. Changing the color in Admin → Appearance recolors the logo everywhere.
 */
export function LogoMark({ className, glow = false }: { className?: string; glow?: boolean }) {
  return (
    <span
      className={cn("relative inline-flex aspect-square h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-[22%] bg-brand", className)}
      style={{
        backgroundImage: "radial-gradient(120% 90% at 30% 15%, rgb(255 255 255 / 0.22), transparent 55%), linear-gradient(160deg, transparent, rgb(0 0 0 / 0.28))",
        boxShadow: glow ? "0 0 0 1px rgb(255 255 255 / 0.08), 0 10px 50px -4px var(--brand)" : undefined,
      }}
      aria-hidden
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny static artwork */}
      <img src="/brand/sc-mark.png" alt="" width={520} height={360} className="w-[82%] select-none" draggable={false} />
    </span>
  );
}

export function Wordmark({ className, size = "md", invert = false }: { className?: string; size?: "sm" | "md"; invert?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className={size === "sm" ? "h-8 w-8" : "h-9 w-9"} />
      <span className={cn("font-display leading-none font-extrabold tracking-tight whitespace-nowrap", size === "sm" ? "text-[0.95rem]" : "text-lg", invert ? "text-white" : "text-fg")}>
        SELFLESS <span className={invert ? "text-white/45" : "text-muted"}>CRICKET</span>
      </span>
    </span>
  );
}

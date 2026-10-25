import { cn } from "@/lib/utils";
import type { MediaRef } from "@/types/content";

/**
 * Responsive image. Cloudinary assets get f_auto/q_auto and a width-based srcset (Cloudinary does the
 * optimization, so we avoid double-processing through next/image). Legacy external URLs render as-is.
 *
 * fit="contain" never crops: the whole image is shown inside the box, and any empty space is filled
 * by a blurred copy of the same image (so tall X screenshots or portraits are never cut off).
 */
export function cloudinaryUrl(url: string, width: number, ratio?: number): string {
  if (!url.includes("/image/upload/")) return url;
  const t = ["f_auto", "q_auto", `w_${width}`, ratio ? `h_${Math.round(width / ratio)},c_fill,g_auto` : "c_limit"].join(",");
  return url.replace("/image/upload/", `/image/upload/${t}/`);
}

const WIDTHS = [320, 480, 640, 828, 1080, 1440];

type Props = {
  media: MediaRef | null;
  ratio?: number;
  sizes?: string;
  priority?: boolean;
  className?: string;
  alt?: string;
  fit?: "cover" | "contain";
};

function sources(media: MediaRef, ratio: number | undefined) {
  const isCld = media.provider === "cloudinary" && media.url.includes("/image/upload/");
  return {
    src: isCld ? cloudinaryUrl(media.url, 828, ratio) : media.url,
    srcSet: isCld ? WIDTHS.map((w) => `${cloudinaryUrl(media.url, w, ratio)} ${w}w`).join(", ") : undefined,
  };
}

export function Picture({ media, ratio = 16 / 9, sizes = "100vw", priority = false, className, alt, fit = "cover" }: Props) {
  // An aspect-* class from the caller wins over the default ratio (e.g. taller boxes on phones).
  const boxStyle = className?.includes("aspect-") ? undefined : { aspectRatio: ratio };

  if (!media) {
    return (
      <div className={cn("flex items-center justify-center bg-surface text-subtle", className)} style={boxStyle} aria-hidden>
        <svg viewBox="0 0 24 24" className="h-8 w-8 opacity-40" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="12" cy="12" r="9" />
          <path d="M15.5 5.5c-2.5 2-2.5 11 0 13M8.5 5.5c2.5 2 2.5 11 0 13" />
        </svg>
      </div>
    );
  }

  const altText = alt ?? media.alt ?? "";
  const shared = {
    loading: priority ? ("eager" as const) : ("lazy" as const),
    fetchPriority: priority ? ("high" as const) : undefined,
    decoding: "async" as const,
  };

  if (fit === "contain") {
    const { src, srcSet } = sources(media, undefined);
    return (
      <div className={cn("relative overflow-hidden bg-ink", className)} style={boxStyle}>
        {/* eslint-disable-next-line @next/next/no-img-element -- decorative blurred backdrop */}
        <img src={src} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-2xl" />
        {/* eslint-disable-next-line @next/next/no-img-element -- Cloudinary handles optimization */}
        <img
          src={src}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={altText}
          {...shared}
          width={media.width ?? 828}
          height={media.height ?? Math.round(828 / ratio)}
          className="relative h-full w-full object-contain"
        />
      </div>
    );
  }

  const { src, srcSet } = sources(media, ratio);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Cloudinary handles optimization
    <img
      src={src}
      srcSet={srcSet}
      sizes={srcSet ? sizes : undefined}
      alt={altText}
      {...shared}
      width={828}
      height={Math.round(828 / ratio)}
      className={cn("bg-surface object-cover", className)}
      style={boxStyle}
    />
  );
}

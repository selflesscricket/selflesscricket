import { cn } from "@/lib/utils";

/**
 * Decorative cricket line-art as a repeating background: seamed ball, stumps with bails, a flat-bladed
 * bat with grip, a top-down pitch with creases and a trophy. Uses currentColor — callers set colour and
 * a low opacity.
 */
export function CricketPattern({ className, size = 240 }: { className?: string; size?: number }) {
  const id = `cricket-pattern-${size}`;
  const s = size / 240;
  return (
    <svg className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} aria-hidden>
      <defs>
        <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse">
          <g transform={`scale(${s})`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            {/* Ball with seam and stitching */}
            <g transform="translate(46 46)">
              <circle r="17" />
              <path d="M-6 -16 C-1 -6 -1 6 -6 16" />
              <path d="M-1 -17 C4 -6 4 6 -1 17" />
              <path d="M-7.5 -9 l-3 -0.6 M-6 -2 l-3.2 0 M-6.2 5 l-3 0.6 M2 -9 l3 -0.6 M3 -2 l3.2 0 M2.6 5 l3 0.6" strokeWidth="1.1" />
            </g>

            {/* Stumps and bails */}
            <g transform="translate(150 18)">
              <path d="M0 8v54M12 8v54M24 8v54" />
              <path d="M-2 5h13M13 5h13" strokeWidth="2" />
              <path d="M-8 64h40" opacity=".6" />
            </g>

            {/* Bat: handle with grip bands, sloped shoulders, wide flat blade with a centre ridge */}
            <g transform="translate(70 168) rotate(-32)">
              <rect x="-2.5" y="-50" width="5" height="22" rx="2" />
              <path d="M-2.5 -44h5M-2.5 -39h5M-2.5 -34h5" strokeWidth="1" opacity=".7" />
              <path d="M-2.5 -28 L-8 -22 V30 Q-8 34 -4 34 H4 Q8 34 8 30 V-22 L2.5 -28" />
              <path d="M0 -20V28" strokeWidth="1" opacity=".5" />
            </g>

            {/* Pitch, top view, with popping and return creases */}
            <g transform="translate(150 120)">
              <rect x="0" y="0" width="44" height="96" rx="2" opacity=".7" />
              <path d="M-6 14h56M-6 82h56M6 6v16M38 6v16M6 74v16M38 74v16" strokeDasharray="4 4" />
              <path d="M19 10h6M19 86h6" strokeWidth="2" />
            </g>

            {/* Trophy */}
            <g transform="translate(100 34)">
              <path d="M-12 0h24v8a12 12 0 0 1 -24 0z" />
              <path d="M-12 3h-5a5 5 0 0 0 5 9M12 3h5a5 5 0 0 1 -5 9" />
              <path d="M0 20v8M-8 32h16M-6 28h12" />
            </g>
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

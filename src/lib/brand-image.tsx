import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { DEFAULT_PRIMARY } from "@/lib/theme";

let markCache: string | null = null;
async function markDataUri(): Promise<string> {
  if (!markCache) {
    const buf = await readFile(path.join(process.cwd(), "public", "brand", "sc-mark.png"));
    markCache = `data:image/png;base64,${buf.toString("base64")}`;
  }
  return markCache;
}

/**
 * Renders the original SC badge on the brand color (and optionally the wordmark) as a PNG.
 * Used for the favicon, Apple touch icon, logo file and default social-share image.
 */
export async function brandImage({ width, height, primary = DEFAULT_PRIMARY, wordmark }: { width: number; height: number; primary?: string; wordmark: boolean }) {
  const mark = await markDataUri();
  const badge = Math.min(width, height) * (wordmark ? 0.42 : 1);
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", alignItems: "center", justifyContent: "center", gap: 48, background: wordmark ? "#05070b" : "transparent" }}>
        <div
          style={{
            width: badge,
            height: badge,
            borderRadius: badge * 0.22,
            background: `linear-gradient(160deg, ${primary}, ${primary})`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- ImageResponse needs a plain img */}
          <img src={mark} width={badge * 0.82} height={badge * 0.82 * (360 / 520)} alt="" />
        </div>
        {wordmark && (
          <div style={{ display: "flex", flexDirection: "column", color: "#ffffff" }}>
            <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -2 }}>SELFLESS</div>
            <div style={{ fontSize: 104, fontWeight: 800, letterSpacing: -2, color: "rgba(255,255,255,0.45)", marginTop: -20 }}>CRICKET</div>
          </div>
        )}
      </div>
    ),
    { width, height },
  );
}

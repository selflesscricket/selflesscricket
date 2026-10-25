/** Brand color utilities. Pure functions so they run on server, client and in tests. */

export const DEFAULT_PRIMARY = "#0984e3";

export const PALETTES: { name: string; value: string }[] = [
  { name: "Selfless Blue", value: "#0984e3" },
  { name: "Deep Teal", value: "#0f8b8d" },
  { name: "Royal Violet", value: "#6c3fd1" },
  { name: "Pitch Green", value: "#1f8a4c" },
  { name: "Leather Red", value: "#c0392b" },
  { name: "Sunset Orange", value: "#d35400" },
  { name: "Night Navy", value: "#1e3a8a" },
];

const HEX = /^#([0-9a-f]{6})$/i;

export function normalizeHex(input: string): string | null {
  let v = input.trim().toLowerCase();
  if (!v.startsWith("#")) v = `#${v}`;
  if (/^#[0-9a-f]{3}$/.test(v)) v = `#${v[1]}${v[1]}${v[2]}${v[2]}${v[3]}${v[3]}`;
  return HEX.test(v) ? v : null;
}

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, "0")).join("")}`;
}

export function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * Text colour for brand-coloured buttons and chips: white whenever it reaches 3:1 (the WCAG level for
 * bold UI text), otherwise near-black for light brand colours.
 */
export function foregroundFor(bg: string): string {
  return contrastRatio(bg, "#ffffff") >= 3 ? "#ffffff" : "#0b1220";
}

export function mix(a: string, b: string, weight: number): string {
  const ca = channels(a);
  const cb = channels(b);
  return toHex([0, 1, 2].map((i) => ca[i] * (1 - weight) + cb[i] * weight) as [number, number, number]);
}

/**
 * Shades the brand color until it reaches `target` contrast against `bg`.
 * Used so links/icons in the brand color stay readable on light and dark surfaces.
 */
export function ensureContrast(color: string, bg: string, target = 4.5): string {
  const towards = luminance(bg) > 0.5 ? "#000000" : "#ffffff";
  let c = color;
  for (let i = 0; i < 20 && contrastRatio(c, bg) < target; i++) c = mix(c, towards, 0.08);
  return c;
}

export type ThemeReport = {
  primary: string;
  foreground: string;
  buttonContrast: number;
  lightText: string;
  darkText: string;
  warnings: string[];
};

export const LIGHT_BG = "#ffffff";
export const DARK_BG = "#0b1018";

export function analyzePrimary(primary: string): ThemeReport {
  const foreground = foregroundFor(primary);
  const buttonContrast = contrastRatio(primary, foreground);
  const lightText = ensureContrast(primary, LIGHT_BG);
  const darkText = ensureContrast(primary, DARK_BG);
  const warnings: string[] = [];
  if (buttonContrast < 3) warnings.push("Button text may be hard to read on this color.");
  if (lightText !== primary) warnings.push("Links on light backgrounds will use a slightly darker shade for readability.");
  if (darkText !== primary) warnings.push("Links in dark mode will use a slightly lighter shade for readability.");
  return { primary, foreground, buttonContrast, lightText, darkText, warnings };
}

/** CSS custom properties consumed by globals.css. One source of truth for the brand color. */
export function themeCss(primary: string): string {
  const p = normalizeHex(primary) ?? DEFAULT_PRIMARY;
  const r = analyzePrimary(p);
  return [
    `:root{--brand:${p};--brand-fg:${r.foreground};--brand-text:${r.lightText};--brand-soft:${mix(p, "#ffffff", 0.9)};}`,
    `[data-theme="dark"]{--brand-text:${r.darkText};--brand-soft:${mix(p, DARK_BG, 0.82)};}`,
  ].join("");
}

import { z } from "zod";

/** Reader-facing filters. Shared by the filter UI, the server query and shareable URLs. */
export const SORTS = [
  { value: "latest", label: "Latest" },
  { value: "most_read", label: "Most Read" },
  { value: "most_liked", label: "Most Liked" },
  { value: "most_discussed", label: "Most Discussed" },
  { value: "trending", label: "Trending Now" },
] as const;

export const PERIODS = [
  { value: "24h", label: "Last 24 hours", hours: 24 },
  { value: "7d", label: "Last 7 days", hours: 24 * 7 },
  { value: "30d", label: "Last 30 days", hours: 24 * 30 },
] as const;

export const READ_TIMES = [
  { value: "short", label: "Under 2 min", min: 0, max: 1 },
  { value: "medium", label: "2–5 min", min: 2, max: 5 },
  { value: "long", label: "Over 5 min", min: 6, max: 999 },
] as const;

const opt = <T extends z.ZodType>(s: T) => s.optional().catch(undefined);

export const filterSchema = z.object({
  q: opt(z.string().trim().max(100)),
  type: opt(z.enum(["news", "match_report", "analysis", "opinion"])),
  format: opt(z.enum(["test", "odi", "t20"])),
  period: opt(z.enum(["24h", "7d", "30d"])),
  read: opt(z.enum(["short", "medium", "long"])),
  sort: z.enum(["latest", "most_read", "most_liked", "most_discussed", "trending"]).catch("latest").default("latest"),
  page: z.coerce.number().int().min(1).max(1000).catch(1).default(1),
});

export type ArticleFilters = z.infer<typeof filterSchema>;

export function parseFilters(params: Record<string, string | string[] | undefined>): ArticleFilters {
  const flat = Object.fromEntries(Object.entries(params).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return filterSchema.parse(flat);
}

/** Query parameters pages read; anything else (?fbclid=, ?utm_source=…) is ignored and not part of the page cache key. */
export const PAGE_QUERY_KEYS = ["q", "type", "format", "period", "read", "sort", "page"] as const;

/** Filtered or paged listing (kept out of search results). Tracking tags alone don't count. */
export function isFilteredQuery(params: Record<string, unknown>): boolean {
  return PAGE_QUERY_KEYS.some((k) => params[k] !== undefined);
}

export function hasActiveFilters(f: ArticleFilters): boolean {
  return Boolean(f.q || f.type || f.format || f.period || f.read || f.sort !== "latest");
}

export function filtersToQuery(f: Partial<ArticleFilters>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) {
    if (v === undefined || v === "" || (k === "sort" && v === "latest") || (k === "page" && v === 1)) continue;
    p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

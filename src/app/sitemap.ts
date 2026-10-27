import type { MetadataRoute } from "next";
import { db } from "@/lib/supabase/server";
import { absoluteUrl } from "@/lib/seo";
import { INFO_PAGES } from "@/lib/info-pages";

export const revalidate = 3600;

/** Only live, indexable content: drafts, scheduled-in-future and archived articles are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date().toISOString();
  const [articles, categories, players, teams, tournaments, years] = await Promise.all([
    db().from("articles").select("slug, updated_at").in("status", ["published", "scheduled"]).lte("published_at", now).order("published_at", { ascending: false }).limit(5000),
    db().from("categories").select("slug, updated_at").eq("active", true),
    db().from("players").select("slug, updated_at"),
    db().from("teams").select("slug, updated_at"),
    db().from("tournaments").select("slug, updated_at"),
    db().rpc("archive_years"),
  ]);
  type Row = { slug: string; updated_at: string };
  const rows = (r: { data: unknown }) => (r.data ?? []) as Row[];
  const staticPages = ["/", "/cricket", "/politics", "/politicians", "/parties", "/regions", "/feedback", "/terms", "/legal", "/copyright", "/blog", "/players", "/teams", "/tournaments", "/year", "/best-stories", "/about", "/contact", "/privacy-policy", ...INFO_PAGES.map((p) => p.href)];
  return [
    ...staticPages.map((p) => ({ url: absoluteUrl(p), changeFrequency: p === "/" ? ("hourly" as const) : ("weekly" as const), priority: p === "/" ? 1 : 0.5 })),
    ...rows(articles).map((a) => ({ url: absoluteUrl(`/posts/${a.slug}`), lastModified: a.updated_at, priority: 0.8 })),
    ...rows(categories).map((c) => ({ url: absoluteUrl(`/category/${c.slug}`), lastModified: c.updated_at, priority: 0.6 })),
    ...rows(players).map((p) => ({ url: absoluteUrl(`/player/${p.slug}`), lastModified: p.updated_at })),
    ...rows(teams).map((t) => ({ url: absoluteUrl(`/team/${t.slug}`), lastModified: t.updated_at })),
    ...rows(tournaments).map((t) => ({ url: absoluteUrl(`/tournament/${t.slug}`), lastModified: t.updated_at })),
    ...((years.data ?? []) as { year: number }[]).map((y) => ({ url: absoluteUrl(`/year/${y.year}`) })),
  ];
}

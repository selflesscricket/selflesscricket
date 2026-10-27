import { INFO_PAGES } from "@/lib/info-pages";

/**
 * The site's main menus. Category items point to a category by its URL slug and appear only while that category
 * exists and is shown (see resolveMenus), so a menu never links to a missing page.
 */
export type MenuItem = { label: string; href: string } | { label: string; slug: string };
export type Menu = { id: "cricket" | "politics" | "browse"; label: string; items: MenuItem[] };

export const MENUS: Menu[] = [
  {
    id: "cricket",
    label: "Cricket",
    items: [
      { label: "All Cricket", href: "/cricket" },
      { label: "IPL", slug: "ipl" },
      { label: "International", slug: "international-cricket" },
      { label: "Records & Stats", slug: "records-stats" },
      { label: "Opinions and Reactions", slug: "opinion-fan-reactions" },
      { label: "Other News", slug: "cricket-other-news" },
    ],
  },
  {
    id: "politics",
    label: "Politics",
    items: [
      { label: "All Politics", href: "/politics" },
      { label: "Indian Politics", slug: "indian-politics" },
      { label: "World Politics", slug: "world-politics" },
      { label: "Elections", slug: "elections-campaigns" },
      { label: "Opinion and Analysis", slug: "political-analysis-opinion" },
      { label: "Other News", slug: "politics-other-news" },
    ],
  },
  {
    id: "browse",
    label: "Browse",
    items: [
      { label: "Teams", href: "/teams" },
      { label: "Players", href: "/players" },
      { label: "Tournaments", href: "/tournaments" },
      { label: "Politicians", href: "/politicians" },
      { label: "Parties", href: "/parties" },
      { label: "Region", href: "/regions" },
    ],
  },
];

export type ResolvedMenu = { id: Menu["id"]; label: string; items: { label: string; href: string }[] };

/** Turns category slugs into links, dropping categories that don't exist (yet) or are hidden. */
export function resolveMenus(activeCategorySlugs: string[]): ResolvedMenu[] {
  const live = new Set(activeCategorySlugs);
  return MENUS.map((m) => ({
    id: m.id,
    label: m.label,
    items: m.items.flatMap((i) => ("href" in i ? [i] : live.has(i.slug) ? [{ label: i.label, href: `/category/${i.slug}` }] : [])),
  }));
}

/** Footer columns (Explore / Company / Legal / Information). */
export const FOOTER_COLUMNS: { title: string; links: { label: string; href: string }[] }[] = [
  {
    title: "Explore",
    links: [
      { label: "Latest News", href: "/search" },
      { label: "Trending", href: "/search?sort=trending" },
      { label: "Cricket", href: "/cricket" },
      { label: "Politics", href: "/politics" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Contact Us", href: "/contact" },
      { label: "Work With Us", href: "/contact?type=work" },
      { label: "Feedback", href: "/feedback" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms of Use", href: "/terms" },
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Legal Inquiries", href: "/legal" },
      { label: "Copyright", href: "/copyright" },
    ],
  },
  { title: "Information", links: INFO_PAGES.map((p) => ({ label: p.title, href: p.href })) },
];

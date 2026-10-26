import "server-only";
import { cached } from "@/lib/cache";
import { db } from "@/lib/supabase/server";

export type SectionKind =
  | "featured"
  | "trending"
  | "most_read"
  | "latest"
  | "category"
  | "best_stories"
  | "editor_picks"
  | "topics"
  | "about"
  | "collaborators"
  | "on_this_day"
  | "ad";

export const SECTION_KINDS: { value: SectionKind; label: string; help: string }[] = [
  { value: "featured", label: "Featured story", help: "The big story at the top. Pick one, or the latest story is used." },
  { value: "trending", label: "Trending Now", help: "Stories gaining views, likes and comments in the last 72 hours." },
  { value: "latest", label: "Latest News", help: "Newest stories, with a Load More button." },
  { value: "most_read", label: "Most read this week", help: "Most viewed in the last 7 days." },
  { value: "category", label: "Category section", help: "Latest stories from one category." },
  { value: "editor_picks", label: "Editor's picks", help: "Stories you choose by hand." },
  { value: "best_stories", label: "Best Stories", help: "All-time most read." },
  { value: "topics", label: "Trending Topics", help: "Players, teams, tournaments, politicians, parties and regions mentioned most this month." },
  { value: "on_this_day", label: "On This Day", help: "Stories published on today's date in earlier years. Hidden when there are none." },
  { value: "about", label: "About + audience figures", help: "Short intro with the figures from Website → About figures." },
  { value: "collaborators", label: "Collaborators", help: "Brands you have worked with." },
  { value: "ad", label: "Advertisement", help: "Shows only when ads are enabled in Settings." },
];

export type HomepageSection = {
  id: string;
  kind: SectionKind;
  title: string;
  item_limit: number;
  sort_order: number;
  visible: boolean;
  category: { id: string; name: string; slug: string } | null;
  picks: { article_id: string; sort_order: number }[];
};

export async function homepageSectionsUncached(includeHidden = false): Promise<HomepageSection[]> {
  let q = db()
    .from("homepage_sections")
    .select("id, kind, title, item_limit, sort_order, visible, category:categories(id, name, slug), picks:homepage_picks(article_id, sort_order)")
    .order("sort_order");
  if (!includeHidden) q = q.eq("visible", true);
  const { data, error } = await q;
  if (error) throw new Error(`homepage: ${error.message}`);
  return ((data ?? []) as unknown as HomepageSection[]).map((s) => ({
    ...s,
    picks: [...s.picks].sort((a, b) => a.sort_order - b.sort_order),
  }));
}

export const homepageSections = cached(homepageSectionsUncached, "home:sections");

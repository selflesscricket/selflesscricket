import type { ArticleType } from "@/lib/article-types";
export type ArticleStatus = "draft" | "scheduled" | "published" | "archived";
export type StoryType = "news" | "match_report" | "analysis" | "opinion";
export type CricketFormat = "test" | "odi" | "t20";

export const STORY_TYPES: { value: StoryType; label: string }[] = [
  { value: "news", label: "News" },
  { value: "match_report", label: "Match Report" },
  { value: "analysis", label: "Analysis" },
  { value: "opinion", label: "Opinion" },
];

export const FORMATS: { value: CricketFormat; label: string }[] = [
  { value: "test", label: "Test" },
  { value: "odi", label: "ODI" },
  { value: "t20", label: "T20" },
];

export type MediaRef = {
  id?: string;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  provider: "cloudinary" | "external";
};

export type CategoryRef = { id?: string; name: string; slug: string };
export type EntityRef = { id: string; name: string; slug: string };

export type ArticleCard = {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  published_at: string;
  reading_minutes: number;
  story_type: StoryType;
  /** Cricket or Politics. */
  article_type?: ArticleType;
  cricket_format: CricketFormat | null;
  like_count: number;
  comment_count: number;
  total_views: number;
  hero: MediaRef | null;
  category: CategoryRef | null;
};

export type ArticleFull = ArticleCard & {
  subtitle: string | null;
  body_html: string;
  updated_at: string;
  author_name: string;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  source_url: string | null;
  comments_enabled: boolean;
  social: MediaRef | null;
  players: EntityRef[];
  teams: EntityRef[];
  tournaments: EntityRef[];
  tags: EntityRef[];
  categories: CategoryRef[];
};

export type Paged<T> = { items: T[]; total: number; page: number; pages: number };

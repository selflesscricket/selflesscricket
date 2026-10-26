/** The two kinds of story the site publishes. Every category belongs to one; an article takes its category's type. */
export const ARTICLE_TYPES = ["cricket", "politics"] as const;
export type ArticleType = (typeof ARTICLE_TYPES)[number];

export const ARTICLE_TYPE_LABELS: Record<ArticleType, string> = { cricket: "Cricket", politics: "Politics" };

export const isArticleType = (v: unknown): v is ArticleType => ARTICLE_TYPES.includes(v as ArticleType);

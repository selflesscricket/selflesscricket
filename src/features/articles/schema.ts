import { z } from "zod";
import { ARTICLE_TYPES } from "@/lib/article-types";

const uuid = z.string().uuid();
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));
const optionalUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/\S+$/.test(v), "Enter a full URL starting with https://");

export const ARTICLE_INTENTS = ["autosave", "draft", "publish", "schedule", "unpublish", "archive"] as const;
export type ArticleIntent = (typeof ARTICLE_INTENTS)[number];

export const articleInputSchema = z.object({
  id: uuid.optional(),
  title: z.string().trim().max(200),
  subtitle: optionalText(300),
  summary: optionalText(400),
  slug: z
    .string()
    .trim()
    .max(120)
    .optional()
    .default("")
    .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Use lowercase letters, numbers and hyphens only."),
  bodyHtml: z.string().max(500_000),
  bodyJson: z.unknown().optional(),
  /** Cricket or Politics. Optional: when left out, it follows the chosen category (or the article's current type). */
  articleType: z.enum(ARTICLE_TYPES).optional(),
  primaryCategoryId: uuid.optional().nullable(),
  categoryIds: z.array(uuid).max(10).default([]),
  tagNames: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  /** Politicians / parties / regions: tag names that also get their Browse group (they're linked like tags). */
  tagGroups: z
    .object({
      politician: z.array(z.string().trim().min(1).max(40)).max(15).default([]),
      party: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
      region: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
    })
    .default({ politician: [], party: [], region: [] }),
  playerIds: z.array(uuid).max(30).default([]),
  /** Players, teams and tournaments typed in the editor that aren't in the lists yet: created on save. */
  newPlayerNames: z.array(z.string().trim().min(2, "Names need at least 2 letters.").max(80)).max(10).default([]),
  newTeamNames: z.array(z.string().trim().min(2, "Names need at least 2 letters.").max(80)).max(10).default([]),
  newTournamentNames: z.array(z.string().trim().min(2, "Names need at least 2 letters.").max(80)).max(10).default([]),
  teamIds: z.array(uuid).max(20).default([]),
  tournamentIds: z.array(uuid).max(10).default([]),
  storyType: z.enum(["news", "match_report", "analysis", "opinion"]).default("news"),
  cricketFormat: z.enum(["test", "odi", "t20"]).optional().nullable(),
  heroMediaId: uuid.optional().nullable(),
  socialMediaId: uuid.optional().nullable(),
  seoTitle: optionalText(70),
  seoDescription: optionalText(170),
  canonicalUrl: optionalUrl,
  sourceUrl: optionalUrl,
  sourceXPostId: optionalText(30),
  authorName: z.string().trim().min(1).max(80).default("Selfless Cricket"),
  commentsEnabled: z.boolean().default(true),
  intent: z.enum(ARTICLE_INTENTS),
  scheduledFor: z.string().datetime({ offset: true }).optional().nullable(),
  /** updated_at the editor loaded; used to detect someone else saving in the meantime. */
  baseUpdatedAt: z.string().optional().nullable(),
});

export type ArticleInput = z.input<typeof articleInputSchema>;
export type ArticleInputParsed = z.output<typeof articleInputSchema>;

/** Rules that depend on the intent (a draft can be half-written; a published story cannot). */
export function publishProblems(input: ArticleInputParsed, bodyText: string, hasMedia = false): string[] {
  if (input.intent === "autosave" || input.intent === "draft" || input.intent === "unpublish" || input.intent === "archive") return [];
  const problems: string[] = [];
  if (input.title.length < 5) problems.push("Add a headline (at least 5 characters).");
  // Any text, image, video or embedded X post counts as the story (embed-only imports have no copied text).
  if (!bodyText.trim() && !hasMedia) problems.push("Write the story body before publishing.");
  if (!input.primaryCategoryId) problems.push("Choose a category.");
  if (input.intent === "schedule") {
    if (!input.scheduledFor) problems.push("Pick a date and time to publish.");
    else if (new Date(input.scheduledFor).getTime() < Date.now() + 60_000) problems.push("The scheduled time must be in the future.");
  }
  return problems;
}

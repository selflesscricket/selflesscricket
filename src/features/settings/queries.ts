import "server-only";
import { unstable_cache } from "next/cache";
import { z } from "zod";
import { DEFAULT_PRIMARY } from "@/lib/theme";
import { db } from "@/lib/supabase/server";

export const SETTINGS_TAG = "settings";

const figure = z.object({ label: z.string(), value: z.string() });
const platform = figure.extend({ image: z.string().optional() });
/** Older rows stored collaborators as plain names; both shapes are accepted. */
const collaborator = z.union([z.string().transform((name) => ({ name, logo: undefined as string | undefined })), z.object({ name: z.string(), logo: z.string().optional() })]);
const link = z.object({ label: z.string(), href: z.string() });

export const settingsSchemas = {
  appearance: z.object({ primary: z.string().default(DEFAULT_PRIMARY) }),
  seo: z.object({
    siteTitle: z.string().default("Selfless Cricket"),
    titleSuffix: z.string().default("Selfless Cricket"),
    description: z.string().default("Cricket and politics news, match stats, player stories and analysis from Selfless Cricket."),
    twitterHandle: z.string().default("@selflesscricket"),
    defaultImage: z.string().optional(),
  }),
  social: z.object({
    x: z.string().default(""),
    instagram: z.string().default(""),
    threads: z.string().default(""),
    youtube: z.string().default(""),
    facebook: z.string().default(""),
    /** WhatsApp channel or chat link; used by whatsapp.selflesscricket.com. */
    whatsapp: z.string().default(""),
    /** Telegram channel or group link; used by telegram.selflesscricket.com. */
    telegram: z.string().default(""),
    /** Which saved links the site shows (footer, header menu, homepage, About, Contact). Short addresses work either way. */
    show: z
      .object({
        x: z.boolean().default(true),
        instagram: z.boolean().default(true),
        threads: z.boolean().default(true),
        youtube: z.boolean().default(true),
        facebook: z.boolean().default(true),
        whatsapp: z.boolean().default(true),
        telegram: z.boolean().default(true),
      })
      .prefault({}),
    email: z.string().default(""),
    /** For legal queries; shown in the footer and on the Contact page. */
    legalEmail: z.string().default("legal@selflesscricket.com"),
  }),
  ads: z.object({
    enabled: z.boolean().default(false),
    client: z.string().default(""),
    slots: z
      .object({ home: z.string(), listing: z.string(), article: z.string(), sidebar: z.string() })
      .default({ home: "", listing: "", article: "", sidebar: "" }),
  }),
  about: z.object({
    platforms: z.array(platform).default([]),
    stats: z.array(figure).default([]),
    collaborators: z.array(collaborator).default([]),
  }),
  /** All reader-facing copy that is not an article: editable in Admin → Website → Page text. */
  content: z.object({
    tickerText: z.string().default("SELFLESS CRICKET"),
    /** Photo behind the homepage's moving text ("" shows the logo badge instead). A site path or Cloudinary URL. */
    tickerImage: z.string().default("/brand/ticker-image.jpg"),
    tagStrip: z.array(z.string()).default([]),
    homeAbout: z.string().default(""),
    aboutHeadline: z.string().default(""),
    aboutParagraphs: z.array(z.string()).default([]),
    timeline: z.array(z.object({ year: z.string(), text: z.string() })).default([]),
    values: z.array(z.object({ title: z.string(), text: z.string() })).default([]),
    footerBlurb: z.string().default(""),
    privacyUpdated: z.string().default(""),
    /** Plain text: "## " starts a heading, "- " a bullet, blank lines separate paragraphs. */
    privacyBody: z.string().default(""),
    /** Terms of Use and Copyright pages: same plain-text format. Placeholders until the site owner writes them. */
    termsBody: z.string().default(
      "These Terms of Use are being prepared by Selfless Cricket and will be published here soon.\n\nUntil then, if you have any question about using this website, please contact us using the details below.",
    ),
    /** Footer → Information pages (src/lib/info-pages.ts): same plain-text format. Starter text until the owner edits it. */
    editorialPolicyBody: z.string().default("Selfless Cricket publishes news, analysis and opinion on cricket and politics. Our aim is to be accurate, fair and clear.\n\n## What we publish\n- News: reports of what happened, based on reliable sources.\n- Analysis: explanation of why something matters, based on facts and records.\n- Opinion: the clearly labelled view of the writer.\n\n## How we work\n- We check important facts before publishing.\n- We name our sources where we can, and credit photos, videos and posts we use.\n- We keep news separate from opinion.\n- We do not publish content in exchange for payment unless it is clearly marked as sponsored.\n\nIf you have a question about our editorial standards, contact us using the details below."),
    correctionsPolicyBody: z.string().default("We work hard to get every story right. When we make a mistake, we correct it quickly and openly.\n\n## How to report a mistake\nContact us using the details below. Tell us the story's link, what is wrong and, if possible, a source for the correct information.\n\n## What we do\n- We review every report as soon as we can.\n- If a story contains a factual error, we fix it and add a note explaining what changed.\n- Small changes such as spelling or formatting are fixed without a note."),
    factCheckPolicyBody: z.string().default("Accuracy matters to us. Before we publish, we check the key facts in every story.\n\n## How we check facts\n- We use official sources, scorecards, records and statements wherever possible.\n- We confirm viral claims, images and videos before sharing them, and say clearly when something could not be verified.\n- We compare information from more than one source on important or sensitive stories.\n\n## Found something wrong?\nIf you think a fact in one of our stories is wrong, contact us using the details below and we will check it again."),
    disclaimerBody: z.string().default("The content on Selfless Cricket is for general information and entertainment only.\n\n- We try to keep everything accurate and up to date, but we cannot guarantee that all information is complete or correct at all times.\n- Opinion pieces reflect the views of their writers, not necessarily those of Selfless Cricket.\n- Some photos, videos and posts belong to their respective owners and are credited where possible.\n- Links to other websites are provided for convenience; we are not responsible for their content.\n\nIf you have a concern about any content on this website, contact us using the details below."),
    copyrightBody: z.string().default(
      "All articles, images, videos, logos and other content on this website belong to Selfless Cricket or to their respective owners, unless stated otherwise.\n\nPlease don't copy or republish our content without permission. If you believe something on this site uses your work without permission, contact us using the details below and we'll look into it.",
    ),
  }),
  /** Menu and footer links: editable in Admin → Website → Menus & links. */
  navigation: z.object({
    headerLinks: z.array(link).default([]),
    browse: z.array(link).default([]),
    footer: z.array(z.object({ title: z.string(), links: z.array(link) })).default([]),
  }),
  xImport: z.object({
    /**
     * true  = imported X posts become full articles: text and image are saved in our database/storage.
     * false = embed only: the article holds just the official X embed; the post's text and media are not stored.
     */
    storePosts: z.boolean().default(true),
    /** The X account whose posts are offered for import (handle without @). */
    account: z.string().default(""),
    /** Category pre-selected when publishing imported posts. */
    defaultCategoryId: z.string().default(""),
  }),
  comments: z.object({
    /** true = comments appear immediately (default); false = every comment waits for approval. */
    autoApprove: z.boolean().default(true),
  }),
  notifications: z.object({
    inquiryEmail: z.string().default(""),
    notifyOnComment: z.boolean().default(false),
  }),
};

export type SettingsKey = keyof typeof settingsSchemas;
export type Settings = { [K in SettingsKey]: z.infer<(typeof settingsSchemas)[K]> };

function parseAll(rows: { key: string; value: unknown }[]): Settings {
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<string, unknown>;
  for (const key of Object.keys(settingsSchemas) as SettingsKey[]) {
    const parsed = settingsSchemas[key].safeParse(map.get(key) ?? {});
    out[key] = parsed.success ? parsed.data : settingsSchemas[key].parse({});
  }
  return out as Settings;
}

/**
 * All site settings, cached until an admin saves (revalidateTag(SETTINGS_TAG)). The raw rows are cached and the
 * defaults applied on every read, so a setting added in an update shows its default right away, even while an
 * older cached copy is still in use.
 */
const settingsRows = unstable_cache(
  async (): Promise<{ key: string; value: unknown }[]> => {
    const { data, error } = await db().from("site_settings").select("key, value").not("key", "like", "secret:%");
    if (error) throw new Error(`settings: ${error.message}`);
    return data ?? [];
  },
  ["site-settings-rows"],
  { tags: [SETTINGS_TAG] },
);

export async function getSettings(): Promise<Settings> {
  return parseAll(await settingsRows());
}

/** Settings with a safe fallback, for the root layout: a DB outage must not blank the whole site. */
export async function getSettingsSafe(): Promise<Settings> {
  try {
    return await getSettings();
  } catch (err) {
    console.error("settings unavailable", err instanceof Error ? err.message : err);
    return parseAll([]);
  }
}

/**
 * Fills story type and cricket format for imported articles, so the reader filters have data.
 * Only touches articles from the old CMS (legacy_id set) that still have the defaults; anything an
 * editor has set is left alone. Safe to re-run.
 *
 *   npm run classify -- [--dry-run]
 *
 * Rules (from facts already in the data, never guessed):
 *   story type — Opinion & Fan Reactions → opinion, Records & Stats → analysis, everything else → news
 *   format     — linked tournament (IPL, T20 World Cup, WPL → T20; ODI World Cup, Champions Trophy → ODI),
 *                otherwise unambiguous wording ("Test match", "ODI", "T20I"…); left empty when unclear.
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local" });
const DRY = process.argv.includes("--dry-run");
const db = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

const TYPE_BY_CATEGORY: Record<string, "opinion" | "analysis"> = { "opinion-fan-reactions": "opinion", "records-stats": "analysis" };
const FORMAT_BY_TOURNAMENT: Record<string, "t20" | "odi"> = {
  ipl: "t20",
  "t20-world-cup": "t20",
  "women-s-premier-league": "t20",
  "odi-world-cup": "odi",
  "icc-champions-trophy": "odi",
};
const PATTERNS: Record<"test" | "odi" | "t20", RegExp> = {
  test: /\b(test (match|matches|series|cricket|career|century|hundred|hundreds|runs|wickets|debut|captain|captaincy|side|team|squad|record|average|numbers)|tests\b|wtc|world test championship)/gi,
  odi: /\b(odis?|one[- ]day internationals?|50[- ]over)\b/gi,
  t20: /\b(t20is?|t20s?|twenty20|ipl)\b/gi,
};

function formatFromText(text: string): "test" | "odi" | "t20" | null {
  const scores = (Object.keys(PATTERNS) as (keyof typeof PATTERNS)[]).map((k) => [k, (text.match(PATTERNS[k]) ?? []).length] as const).sort((a, b) => b[1] - a[1]);
  const [[best, n], [, second]] = scores;
  return n > 0 && n > second ? best : null; // ties or no mentions → leave empty
}

type Row = {
  id: string;
  title: string;
  body_text: string;
  story_type: string;
  cricket_format: string | null;
  category: { slug: string } | null;
  article_tournaments: { tournament: { slug: string } | null }[];
};

const { data, error } = await db
  .from("articles")
  .select("id, title, body_text, story_type, cricket_format, category:categories!articles_primary_category_id_fkey(slug), article_tournaments(tournament:tournaments(slug))")
  .not("legacy_id", "is", null)
  .limit(5000);
if (error) throw error;

const updates: { id: string; story_type?: string; cricket_format?: string }[] = [];
for (const a of data as unknown as Row[]) {
  const patch: { id: string; story_type?: string; cricket_format?: string } = { id: a.id };
  const type = a.category ? TYPE_BY_CATEGORY[a.category.slug] : undefined;
  if (a.story_type === "news" && type) patch.story_type = type;
  if (!a.cricket_format) {
    const fromTournament = [...new Set(a.article_tournaments.map((t) => (t.tournament ? FORMAT_BY_TOURNAMENT[t.tournament.slug] : undefined)).filter(Boolean))];
    const format = fromTournament.length === 1 ? fromTournament[0] : formatFromText(`${a.title} ${a.body_text}`);
    if (format) patch.cricket_format = format;
  }
  if (patch.story_type || patch.cricket_format) updates.push(patch);
}

const tally = (k: "story_type" | "cricket_format") => updates.reduce<Record<string, number>>((m, u) => (u[k] ? ((m[u[k]!] = (m[u[k]!] ?? 0) + 1), m) : m), {});
console.log(`${updates.length} of ${data.length} articles to update`, { types: tally("story_type"), formats: tally("cricket_format") });

if (!DRY) {
  for (let i = 0; i < updates.length; i += 10) {
    await Promise.all(
      updates.slice(i, i + 10).map(async ({ id, ...patch }) => {
        const { error: e } = await db.from("articles").update(patch).eq("id", id);
        if (e) throw new Error(`${id}: ${e.message}`);
      }),
    );
  }
  console.log("Done.");
}

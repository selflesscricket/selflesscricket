/**
 * Posts imported from X often reuse the same text as headline, summary and first paragraph.
 * These helpers make sure readers see each piece of text once.
 */

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/&[a-z#0-9]+;/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/** True when one text is the other, or one simply starts with the other. */
export function echoes(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  const [short, long] = x.length <= y.length ? [x, y] : [y, x];
  return long === short || (short.length >= 20 && long.startsWith(short));
}

/** Summary to show under a headline on cards, or null if it would only repeat the headline. */
export function distinctSummary(title: string, summary: string | null | undefined): string | null {
  if (!summary) return null;
  if (!echoes(title, summary)) return summary;
  // "Headline. More detail…" → keep only the extra detail, if there is enough of it.
  const rest = summary.trim().slice(title.trim().length).replace(/^[\s.,:;!?–—-]+/, "");
  return norm(summary).startsWith(norm(title)) && rest.length >= 40 ? rest : null;
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Removes a leading repeat of the headline from the article body (whole paragraph or its first sentence). */
export function stripTitleFromBody(title: string, html: string): string {
  const m = html.match(/^\s*<p>([\s\S]*?)<\/p>/);
  if (!m) return html;
  const inner = m[1];
  const text = inner.replace(/<[^>]+>/g, " ");
  if (norm(text) === norm(title)) return html.slice(m[0].length);
  for (const candidate of [escapeHtml(title.trim()), title.trim()]) {
    if (inner.startsWith(candidate)) {
      const rest = inner.slice(candidate.length).replace(/^(\s|<br\s*\/?>)+/i, "");
      return rest.replace(/<[^>]+>/g, "").trim() ? html.replace(m[0], `<p>${rest}</p>`) : html.slice(m[0].length);
    }
  }
  return html;
}

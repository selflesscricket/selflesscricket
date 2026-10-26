import { latestArticles } from "@/features/articles/queries";
import { getSettings } from "@/features/settings/queries";
import { absoluteUrl, siteUrl } from "@/lib/seo";

export const revalidate = 600;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export async function GET() {
  const [items, { seo }] = await Promise.all([latestArticles(30, [], "any"), getSettings()]);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(seo.siteTitle)}</title><link>${siteUrl()}</link><description>${esc(seo.description)}</description><language>en-in</language>
${items
  .map(
    (a) =>
      `<item><title>${esc(a.title)}</title><link>${absoluteUrl(`/posts/${a.slug}`)}</link><guid>${absoluteUrl(`/posts/${a.slug}`)}</guid><pubDate>${new Date(a.published_at).toUTCString()}</pubDate>${
        a.summary ? `<description>${esc(a.summary)}</description>` : ""
      }${a.category ? `<category>${esc(a.category.name)}</category>` : ""}</item>`,
  )
  .join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}

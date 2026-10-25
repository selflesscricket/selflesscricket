import { NextResponse } from "next/server";
import { z } from "zod";
import { quickSearchArticles } from "@/features/articles/queries";
import { searchEntities } from "@/features/taxonomy/queries";
import { errorResponse } from "@/lib/api";
import { HttpError, ipHash, rateLimit } from "@/lib/security";

export async function GET(req: Request) {
  try {
    const q = z.string().trim().min(2).max(100).safeParse(new URL(req.url).searchParams.get("q"));
    if (!q.success) throw new HttpError(400, "Search needs at least two characters.");
    // The rate-limit check runs alongside the searches instead of before them (one database round trip saved).
    const [allowed, articles, entities] = await Promise.all([
      ipHash().then((ip) => rateLimit(`search:${ip}`, 60, 60)),
      quickSearchArticles(q.data, 8),
      searchEntities(q.data),
    ]);
    if (!allowed) throw new HttpError(429, "Too many searches.");
    return NextResponse.json(
      {
        articles: articles.map((a) => ({ title: a.title, slug: a.slug, published_at: a.published_at, category: a.category })),
        ...entities,
      },
      // Never stored by shared caches: Netlify's CDN ignores the ?q= part of the address, so a cached answer
      // for one search would be returned for every other search.
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch (err) {
    return errorResponse(err);
  }
}

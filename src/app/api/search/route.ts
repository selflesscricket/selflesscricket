import { NextResponse } from "next/server";
import { z } from "zod";
import { listArticles } from "@/features/articles/queries";
import { searchEntities } from "@/features/taxonomy/queries";
import { errorResponse } from "@/lib/api";
import { HttpError, ipHash, rateLimit } from "@/lib/security";

export async function GET(req: Request) {
  try {
    const q = z.string().trim().min(2).max(100).safeParse(new URL(req.url).searchParams.get("q"));
    if (!q.success) throw new HttpError(400, "Search needs at least two characters.");
    if (!(await rateLimit(`search:${await ipHash()}`, 60, 60))) throw new HttpError(429, "Too many searches.");
    const [articles, entities] = await Promise.all([listArticles({ kind: "all" }, { q: q.data }, 8), searchEntities(q.data)]);
    return NextResponse.json(
      {
        articles: articles.items.map((a) => ({ title: a.title, slug: a.slug, published_at: a.published_at, category: a.category })),
        ...entities,
      },
      { headers: { "cache-control": "public, s-maxage=60" } },
    );
  } catch (err) {
    return errorResponse(err);
  }
}

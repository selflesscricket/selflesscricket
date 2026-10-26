import { NextResponse } from "next/server";
import { parseFilters } from "@/features/articles/filters";
import { listArticles } from "@/features/articles/queries";
import { errorResponse } from "@/lib/api";

/** Paginated latest stories for the homepage "Load more" button. */
export async function GET(req: Request) {
  try {
    const filters = parseFilters(Object.fromEntries(new URL(req.url).searchParams));
    const page = await listArticles({ kind: "mixed" }, filters, 8);
    // Not stored by shared caches: Netlify's CDN ignores the query string (?page=2), so every page would get page 1.
    return NextResponse.json(page, { headers: { "cache-control": "private, no-store" } });
  } catch (err) {
    return errorResponse(err);
  }
}

import { NextResponse } from "next/server";
import { parseFilters } from "@/features/articles/filters";
import { listArticles } from "@/features/articles/queries";
import { errorResponse } from "@/lib/api";

/** Paginated latest stories for the homepage "Load more" button. */
export async function GET(req: Request) {
  try {
    const filters = parseFilters(Object.fromEntries(new URL(req.url).searchParams));
    const page = await listArticles({ kind: "all" }, filters, 8);
    return NextResponse.json(page, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
  } catch (err) {
    return errorResponse(err);
  }
}

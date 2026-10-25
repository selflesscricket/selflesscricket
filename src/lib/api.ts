import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, HttpError } from "@/lib/security";
import { db } from "@/lib/supabase/server";

/** Field-level messages for forms, keyed by the first path segment. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

export const MAX_JSON_BYTES = 16 * 1024;

/** Wraps a JSON POST handler: same-origin check, body parsing, uniform errors, no stack traces leaked. */
export function jsonPost<T extends z.ZodType>(schema: T, fn: (input: z.infer<T>) => Promise<unknown>) {
  return async (req: Request) => {
    try {
      await assertSameOrigin();
      // Public JSON endpoints only take small bodies (comments are capped at 2,000 characters).
      const raw = await req.text();
      if (raw.length > MAX_JSON_BYTES) return NextResponse.json({ error: "That request is too large." }, { status: 413 });
      let body: unknown = null;
      try {
        body = JSON.parse(raw);
      } catch {
        body = null;
      }
      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Please check the form.", fields: fieldErrors(parsed.error) }, { status: 400 });
      }
      return NextResponse.json(await fn(parsed.data));
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status });
  console.error(err instanceof Error ? err.message : err);
  return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
}

export async function assertLiveArticle(id: string): Promise<{ id: string; slug: string; comments_enabled: boolean }> {
  const { data } = await db()
    .from("articles")
    .select("id, slug, comments_enabled")
    .eq("id", id)
    .in("status", ["published", "scheduled"])
    .lte("published_at", new Date().toISOString())
    .maybeSingle();
  if (!data) throw new HttpError(404, "Story not found.");
  return data;
}

"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import type { ArticleInput } from "./schema";
import { duplicateArticle, saveArticle, setArticlesStatus, type SaveResult } from "./service";

export async function saveArticleAction(input: ArticleInput): Promise<SaveResult> {
  const admin = await requireAdmin();
  return saveArticle(admin, input);
}

const bulkSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(200), action: z.enum(["publish", "unpublish", "archive", "delete"]) });

export async function bulkArticlesAction(input: z.input<typeof bulkSchema>): Promise<{ ok: boolean; error?: string; notice?: string }> {
  const admin = await requireAdmin();
  const parsed = bulkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Select at least one article." };
  const { skipped } = await setArticlesStatus(admin, parsed.data.ids, parsed.data.action);
  return { ok: true, notice: skipped ? `${skipped} article${skipped === 1 ? " has" : "s have"} no category and ${skipped === 1 ? "was" : "were"} not published. Open ${skipped === 1 ? "it" : "them"} and pick a category.` : undefined };
}

export async function duplicateArticleAction(id: string): Promise<never> {
  const admin = await requireAdmin();
  const newId = await duplicateArticle(admin, z.string().uuid().parse(id));
  redirect(`/sc-control/articles/${newId}`);
}

import { z } from "zod";

const LINKS = /https?:\/\/|www\./gi;

export const commentSchema = z.object({
  articleId: z.string().uuid(),
  name: z.string().trim().min(1, "Enter your name.").max(60, "Keep your name under 60 characters."),
  email: z
    .string()
    .trim()
    .max(254)
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.string().email("Enter a valid email, or leave it empty.").optional()),
  body: z
    .string()
    .trim()
    .min(2, "Write a comment first.")
    .max(2000, "Comments can be up to 2,000 characters.")
    .refine((v) => (v.match(LINKS) ?? []).length <= 2, "Comments can contain at most two links."),
  // Spam traps: a hidden field bots fill in, and the time the form was rendered.
  website: z.string().max(0).optional().default(""),
  renderedAt: z.coerce.number().int().positive(),
});

export type CommentInput = z.input<typeof commentSchema>;

export const reportSchema = z.object({
  commentId: z.string().uuid(),
  reason: z.string().trim().max(300).optional(),
});

/** Bots submit instantly; people take at least a few seconds to type a comment. */
export function looksAutomated(renderedAt: number, now = Date.now()): boolean {
  return now - renderedAt < 3000 || now - renderedAt > 1000 * 60 * 60 * 24;
}

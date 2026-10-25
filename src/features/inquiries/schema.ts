import { z } from "zod";

export const inquirySchema = z.object({
  kind: z.enum(["contact", "work"]),
  name: z.string().trim().min(1, "Enter your name.").max(100),
  email: z.string().trim().email("Enter a valid email address.").max(254),
  company: z.string().trim().max(120).optional().default(""),
  message: z.string().trim().min(10, "Tell us a little more (at least 10 characters).").max(5000),
  website: z.string().max(0).optional().default(""),
  renderedAt: z.coerce.number().int().positive(),
});

export type InquiryInput = z.input<typeof inquirySchema>;

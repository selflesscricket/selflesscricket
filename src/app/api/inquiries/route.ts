import { refreshAdmin } from "@/lib/cache";
import { looksAutomated } from "@/features/comments/schema";
import { inquirySchema } from "@/features/inquiries/schema";
import { getSettings } from "@/features/settings/queries";
import { jsonPost } from "@/lib/api";
import { inquiryEmail, sendEmail } from "@/lib/email";
import { integrations } from "@/lib/env";
import { HttpError, ipHash, rateLimit } from "@/lib/security";
import { db } from "@/lib/supabase/server";

/** Contact and work inquiries: always stored; emailed to the team when Resend is configured. */
export const POST = jsonPost(inquirySchema, async (input) => {
  const ip = await ipHash();
  if (!(await rateLimit(`inquiry:${ip}`, 5, 3600))) throw new HttpError(429, "Too many messages. Please try again later.");
  if (input.website || looksAutomated(input.renderedAt)) return { ok: true };

  const { error } = await db().from("inquiries").insert({
    kind: input.kind,
    name: input.name,
    email: input.email,
    company: input.company || null,
    message: input.message,
    ip_hash: ip,
  });
  if (error) throw new Error(`inquiry insert: ${error.message}`);
  refreshAdmin();

  const { notifications } = await getSettings();
  if (integrations.email() && notifications.inquiryEmail) {
    // The inquiry is already saved, so a mail failure must not fail the reader's submission.
    await sendEmail({ to: notifications.inquiryEmail, replyTo: input.email, ...inquiryEmail(input) }).catch((e) =>
      console.error("inquiry email failed", e instanceof Error ? e.message : e),
    );
  }
  return { ok: true };
});

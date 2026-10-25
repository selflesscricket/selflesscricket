"use server";

import { z } from "zod";
import { refreshAdmin } from "@/lib/cache";
import { audit, requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";

const schema = z.object({ id: z.string().uuid(), status: z.enum(["new", "read", "replied", "archived"]) });

export async function setInquiryStatusAction(input: z.input<typeof schema>): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  const p = schema.parse(input);
  const { error } = await db().from("inquiries").update({ status: p.status }).eq("id", p.id);
  await audit(admin.id, "inquiry.status", "inquiry", p.id, { status: p.status });
  refreshAdmin();
  return { ok: !error };
}

export async function deleteInquiryAction(id: string): Promise<{ ok: boolean }> {
  const admin = await requireAdmin();
  const { error } = await db().from("inquiries").delete().eq("id", z.string().uuid().parse(id));
  await audit(admin.id, "inquiry.delete", "inquiry", id);
  refreshAdmin();
  return { ok: !error };
}

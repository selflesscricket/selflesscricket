import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";
import { PreviewFrame } from "./preview-frame";

export const metadata = { title: "Preview", robots: { index: false, follow: false } };

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const { data } = await db().from("articles").select("id, title, status").eq("id", id.data).maybeSingle();
  if (!data) notFound();
  return <PreviewFrame id={data.id} title={data.title} status={data.status} />;
}

import Link from "next/link";
import { AdminHeader, Notice } from "@/components/admin/ui";
import { integrations } from "@/lib/env";
import { db } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { InquiryList, type Inquiry } from "./inquiry-list";

export const metadata = { title: "Inquiries" };

const TABS = [
  { id: "open", label: "Open" },
  { id: "work", label: "Work inquiries" },
  { id: "replied", label: "Replied" },
  { id: "archived", label: "Archived" },
] as const;

export default async function InquiriesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: rawTab } = await searchParams;
  const tab = TABS.find((t) => t.id === rawTab)?.id ?? "open";
  let q = db().from("inquiries").select("id, kind, name, email, company, message, status, created_at");
  if (tab === "open") q = q.in("status", ["new", "read"]);
  else if (tab === "work") q = q.eq("kind", "work").neq("status", "archived");
  else q = q.eq("status", tab);
  const { data } = await q.order("created_at", { ascending: false }).limit(100);
  return (
    <>
      <AdminHeader title="Inquiries" description="Messages from the contact and work-inquiry forms." />
      {!integrations.email() && (
        <div className="mb-4">
          <Notice tone="warning">Email notifications are off because Resend is not configured. Messages are still saved here.</Notice>
        </div>
      )}
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border">
        {TABS.map((t) => (
          <Link key={t.id} href={`/sc-control/inquiries?tab=${t.id}`} className={cn("-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium", tab === t.id ? "border-brand text-brand-text" : "border-transparent text-muted hover:text-fg")}>
            {t.label}
          </Link>
        ))}
      </nav>
      <InquiryList items={(data ?? []) as Inquiry[]} />
    </>
  );
}

import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { CommentList, type ModComment } from "./comment-list";

export const metadata = { title: "Comments" };

const TABS = [
  { id: "pending", label: "Awaiting review" },
  { id: "reported", label: "Reported" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "hidden", label: "Hidden" },
] as const;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.tab)?.id ?? "pending";
  const page = Math.max(1, Number(sp.page) || 1);
  const size = 30;

  let q = db()
    .from("comments")
    .select("id, display_name, email, body, status, report_count, created_at, moderated_at, article:articles(id, title, slug), reports:comment_reports(reason, created_at, resolved_at)", { count: "exact" });
  q = tab === "reported" ? q.gt("report_count", 0) : q.eq("status", tab);
  const { data, count } = await q.order("created_at", { ascending: tab === "pending" }).range((page - 1) * size, page * size - 1);

  const counts = await Promise.all(
    TABS.map(async (t) => {
      const base = db().from("comments").select("id", { count: "exact", head: true });
      return (await (t.id === "reported" ? base.gt("report_count", 0) : base.eq("status", t.id))).count ?? 0;
    }),
  );

  return (
    <>
      <AdminHeader title="Comments" description="Reader comments appear on the site only after you approve them." />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border" aria-label="Comment status">
        {TABS.map((t, i) => (
          <Link
            key={t.id}
            href={`/sc-control/comments?tab=${t.id}`}
            className={cn("-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium", tab === t.id ? "border-brand text-brand-text" : "border-transparent text-muted hover:text-fg")}
          >
            {t.label} <span className="ml-1 text-xs tabular-nums">{counts[i]}</span>
          </Link>
        ))}
      </nav>
      <CommentList comments={(data ?? []) as unknown as ModComment[]} tab={tab} />
      {(count ?? 0) > page * size && (
        <Link href={`/sc-control/comments?tab=${tab}&page=${page + 1}`} className="mt-4 inline-block text-sm text-brand-text">Next page →</Link>
      )}
    </>
  );
}

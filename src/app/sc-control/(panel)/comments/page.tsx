import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { CommentList, type ModComment } from "./comment-list";

export const metadata = { title: "Comments" };

const TABS = [
  { id: "all", label: "All comments" },
  { id: "pending", label: "Awaiting review" },
  { id: "reported", label: "Reported" },
  { id: "approved", label: "Approved" },
  { id: "rejected", label: "Rejected" },
  { id: "hidden", label: "Hidden" },
] as const;

export default async function CommentsPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; q?: string }> }) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.id === sp.tab)?.id ?? "pending";
  // Search by commenter name or comment text (commas and brackets would break the filter syntax, so they're dropped).
  const term = (sp.q ?? "").trim().slice(0, 80).replace(/[,()%_\\]/g, " ").trim();
  const page = Math.max(1, Number(sp.page) || 1);
  const size = 30;

  let q = db()
    .from("comments")
    .select("id, display_name, email, body, status, report_count, created_at, moderated_at, article:articles(id, title, slug), reports:comment_reports(reason, created_at, resolved_at)", { count: "exact" });
  if (tab === "reported") q = q.gt("report_count", 0);
  else if (tab !== "all") q = q.eq("status", tab);
  if (term) q = q.or(`display_name.ilike.%${term}%,body.ilike.%${term}%`);
  const { data, count } = await q.order("created_at", { ascending: tab === "pending" }).range((page - 1) * size, page * size - 1);

  const counts = await Promise.all(
    TABS.map(async (t) => {
      const base = db().from("comments").select("id", { count: "exact", head: true });
      return (await (t.id === "all" ? base : t.id === "reported" ? base.gt("report_count", 0) : base.eq("status", t.id))).count ?? 0;
    }),
  );

  return (
    <>
      <AdminHeader title="Comments" description="Reader comments appear on the site only after you approve them." />
      <nav className="mb-4 flex gap-1 overflow-x-auto border-b border-border" aria-label="Comment status">
        {TABS.map((t, i) => (
          <Link
            key={t.id}
            href={`/sc-control/comments?tab=${t.id}${term ? `&q=${encodeURIComponent(term)}` : ""}`}
            className={cn("-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium", tab === t.id ? "border-brand text-brand-text" : "border-transparent text-muted hover:text-fg")}
          >
            {t.label} <span className="ml-1 text-xs tabular-nums">{counts[i]}</span>
          </Link>
        ))}
      </nav>
      <form className="mb-4 flex gap-2" role="search">
        <input type="hidden" name="tab" value={tab} />
        <input
          name="q"
          defaultValue={term}
          placeholder="Search by name or comment text…"
          aria-label="Search comments"
          className="h-11 min-w-0 flex-1 rounded-full border border-border bg-card px-4 text-sm outline-none focus:border-brand"
        />
        <button type="submit" className="h-11 rounded-full bg-brand px-5 text-sm font-bold text-brand-fg">Search</button>
        {term && <Link href={`/sc-control/comments?tab=${tab}`} className="inline-flex h-11 items-center rounded-full px-4 text-sm font-semibold text-muted hover:text-fg">Clear</Link>}
      </form>
      <CommentList comments={(data ?? []) as unknown as ModComment[]} tab={tab} />
      {(count ?? 0) > page * size && (
        <Link href={`/sc-control/comments?tab=${tab}&page=${page + 1}${term ? `&q=${encodeURIComponent(term)}` : ""}`} className="mt-4 inline-block text-sm text-brand-text">Next page →</Link>
      )}
    </>
  );
}

import { ArrowRight, CalendarClock, FileText, Inbox, MessageSquare, PenLine, PenSquare } from "lucide-react";
import Link from "next/link";
import { Panel, StatusBadge } from "@/components/admin/ui";
import { XModeToggle } from "@/components/admin/x-mode-toggle";
import { XGlyph } from "@/components/admin/x-glyph";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { getSettings } from "@/features/settings/queries";
import { requireAdmin } from "@/lib/auth/session";
import { db } from "@/lib/supabase/server";
import { cachedAdmin } from "@/lib/cache";
import { formatDate, formatDateTime, relativeTime } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

const head = (q: ReturnType<ReturnType<typeof db>["from"]>) => q.select("id", { count: "exact", head: true });

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

type Row = { id: string; title: string; status: string; published_at: string | null; updated_at: string };

/** Dashboard numbers and lists in one cached bundle (cleared whenever content changes; at most a minute old). */
const dashboardData = cachedAdmin(
  async () => {
    const now = new Date().toISOString();
    const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
    const [live, drafts, scheduled, comments, inquiries, recent, draftList] = await Promise.all([
      head(db().from("articles")).in("status", ["published", "scheduled"]).lte("published_at", now),
      head(db().from("articles")).eq("status", "draft"),
      head(db().from("articles")).eq("status", "scheduled").gt("published_at", now),
      head(db().from("comments")).gte("created_at", weekAgo),
      head(db().from("inquiries")).eq("status", "new"),
      db().from("articles").select("id, title, status, published_at, updated_at").in("status", ["published", "scheduled"]).not("published_at", "is", null).order("published_at", { ascending: false }).limit(6),
      db().from("articles").select("id, title, status, published_at, updated_at").eq("status", "draft").order("updated_at", { ascending: false }).limit(6),
    ]);
    // Only plain values go into the cache.
    return {
      live: { count: live.count },
      drafts: { count: drafts.count },
      scheduled: { count: scheduled.count },
      comments: { count: comments.count },
      inquiries: { count: inquiries.count },
      recent: { data: recent.data },
      draftList: { data: draftList.data },
    };
  },
  "admin:dashboard",
  60,
);

export default async function DashboardPage() {
  const [admin, settings, { live, drafts, scheduled, comments, inquiries, recent, draftList }] = await Promise.all([requireAdmin(), getSettings(), dashboardData()]);

  const stats = [
    { label: "Live stories", value: live.count ?? 0, href: "/sc-control/articles?status=published", icon: FileText },
    { label: "Drafts", value: drafts.count ?? 0, href: "/sc-control/articles?status=draft", icon: PenLine },
    { label: "Scheduled", value: scheduled.count ?? 0, href: "/sc-control/articles?status=scheduled", icon: CalendarClock },
    { label: "Comments this week", value: comments.count ?? 0, href: "/sc-control/comments?tab=approved", icon: MessageSquare },
  ];
  const firstName = (admin.name ?? admin.email.split("@")[0]).split(" ")[0];
  const newMessages = inquiries.count ?? 0;

  return (
    <div className="space-y-6">
      <section className="relative isolate overflow-hidden rounded-3xl bg-ink p-5 text-white sm:p-8">
        <CricketPattern className="text-white opacity-[0.06]" />
        <div className="pointer-events-none absolute -top-24 -right-16 -z-10 h-72 w-72 rounded-full bg-brand opacity-40 blur-[90px]" />
        <p className="text-sm font-semibold text-white/60">{greeting()},</p>
        <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight capitalize sm:text-4xl">{firstName} 👋</h1>
        <div className="mt-5 grid gap-2 sm:flex sm:flex-wrap">
          <Link href="/sc-control/articles/new" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-brand px-6 text-sm font-bold text-brand-fg shadow-[0_10px_30px_-10px_var(--brand)] transition hover:brightness-110">
            <PenSquare className="h-4 w-4" /> Write a story
          </Link>
          <Link href="/sc-control/import-x" className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white/10 px-6 text-sm font-bold ring-1 ring-white/15 transition hover:bg-white/20">
            <XGlyph className="h-4 w-4" /> Post from X
          </Link>
        </div>
      </section>

      {newMessages > 0 && (
        <Link href="/sc-control/inquiries" className="flex items-center gap-3 rounded-3xl bg-brand/10 p-4 ring-1 ring-brand/25 transition hover:bg-brand/15">
          <Inbox className="h-5 w-5 text-brand-text" />
          <span className="flex-1 text-sm font-semibold">
            {newMessages} new message{newMessages === 1 ? "" : "s"} from the contact form
          </span>
          <ArrowRight className="h-4 w-4 text-brand-text" />
        </Link>
      )}

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="group rounded-3xl bg-card p-4 shadow-card ring-1 ring-border/60 transition hover:-translate-y-0.5 hover:ring-brand/50 sm:p-5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface text-muted transition group-hover:bg-brand group-hover:text-brand-fg">
              <s.icon className="h-[18px] w-[18px]" />
            </span>
            <dd className="mt-3 font-display text-2xl font-extrabold tabular-nums sm:text-3xl">{s.value}</dd>
            <dt className="text-xs font-semibold text-muted sm:text-sm">{s.label}</dt>
          </Link>
        ))}
      </dl>

      <XModeToggle initial={settings.xImport.storePosts} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Recently published" actions={<Link href="/sc-control/articles?status=published" className="text-xs font-bold text-brand-text hover:underline">See all</Link>}>
          <StoryList rows={(recent.data ?? []) as Row[]} empty="Nothing published yet." when={(r) => (r.published_at && new Date(r.published_at) > new Date() ? `Scheduled for ${formatDateTime(r.published_at)} IST` : `Published ${formatDate(r.published_at)}`)} />
        </Panel>
        <Panel title="Your drafts" actions={<Link href="/sc-control/articles?status=draft" className="text-xs font-bold text-brand-text hover:underline">See all</Link>}>
          <StoryList rows={(draftList.data ?? []) as Row[]} empty="No drafts. Start one with “Write a story”." when={(r) => `Last saved ${relativeTime(r.updated_at)}`} />
        </Panel>
      </div>
    </div>
  );
}

function StoryList({ rows, empty, when }: { rows: Row[]; empty: string; when: (r: Row) => string }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ul className="-mx-2 space-y-0.5">
      {rows.map((a) => (
        <li key={a.id}>
          <Link href={`/sc-control/articles/${a.id}`} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition hover:bg-surface">
            <span className="min-w-0 flex-1">
              <span className="line-clamp-1 text-sm font-semibold">{a.title}</span>
              <span className="block text-xs text-subtle">{when(a)}</span>
            </span>
            <span className="hidden shrink-0 sm:block">
              <StatusBadge status={a.status} publishedAt={a.published_at} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

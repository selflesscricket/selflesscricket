import { PenSquare } from "lucide-react";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { adminListArticles, adminListSchema } from "@/features/articles/admin-queries";
import { ARTICLE_TYPE_LABELS, ARTICLE_TYPES } from "@/lib/article-types";
import { db } from "@/lib/supabase/server";
import { STORY_TYPES } from "@/types/content";
import { ArticleTable } from "./article-table";

export const metadata = { title: "Articles" };

type Props = { searchParams: Promise<Record<string, string | undefined>> };

export default async function ArticlesPage({ searchParams }: Props) {
  const f = adminListSchema.parse(await searchParams);
  const [list, { data: cats }] = await Promise.all([adminListArticles(f), db().from("categories").select("id, name, article_type").order("name")]);
  const qs = (page: number) => {
    const p = new URLSearchParams(Object.entries({ ...f, page: String(page) }).filter(([, v]) => v) as [string, string][]);
    return `/sc-control/articles?${p}`;
  };
  return (
    <>
      <AdminHeader title="Articles" description={`${list.total} article${list.total === 1 ? "" : "s"}`} actions={<ButtonLink href="/sc-control/articles/new"><PenSquare className="h-4 w-4" /> Write article</ButtonLink>} />
      <form className="mb-4 grid gap-2 rounded-3xl bg-card p-3 shadow-card ring-1 ring-border/60 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto]" role="search">
        <Input name="q" defaultValue={f.q} placeholder="Search headlines…" aria-label="Search headlines" />
        <Select name="status" defaultValue={f.status ?? ""} aria-label="Status">
          <option value="">All statuses</option>
          <option value="draft">Drafts</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
          <option value="archived">Archived</option>
        </Select>
        <Select name="articleType" defaultValue={f.articleType ?? ""} aria-label="Article type">
          <option value="">Cricket & Politics</option>
          {ARTICLE_TYPES.map((t) => <option key={t} value={t}>{ARTICLE_TYPE_LABELS[t]}</option>)}
        </Select>
        <Select name="category" defaultValue={f.category ?? ""} aria-label="Category">
          <option value="">All categories</option>
          {((cats ?? []) as { id: string; name: string; article_type?: string }[]).map((c) => (
            <option key={c.id} value={c.id}>{c.name}{c.article_type === "politics" ? " (Politics)" : ""}</option>
          ))}
        </Select>
        <Select name="type" defaultValue={f.type ?? ""} aria-label="Story type">
          <option value="">All types</option>
          {STORY_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
        </Select>
        <button type="submit" className="h-11 rounded-full bg-brand px-5 text-sm font-bold text-brand-fg">Filter</button>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted sm:col-span-2 lg:col-span-6">
          <span className="w-full sm:w-auto">Published between</span>
          <Input type="date" name="from" defaultValue={f.from} aria-label="From date" className="min-w-0 flex-1 sm:max-w-44" />
          <span>and</span>
          <Input type="date" name="to" defaultValue={f.to} aria-label="To date" className="min-w-0 flex-1 sm:max-w-44" />
        </div>
      </form>
      <ArticleTable rows={list.items} />
      {list.pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          <span className="text-muted">Page {f.page} of {list.pages}</span>
          <div className="flex gap-2">
            {f.page > 1 && <ButtonLink variant="secondary" size="sm" href={qs(f.page - 1)}>Previous</ButtonLink>}
            {f.page < list.pages && <ButtonLink variant="secondary" size="sm" href={qs(f.page + 1)}>Next</ButtonLink>}
          </div>
        </nav>
      )}
    </>
  );
}

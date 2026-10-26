import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { activeCategories, categoriesOfType, categoryCounts } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 900;
export const metadata = pageMetadata({ title: "Categories", description: "Browse every Selfless Cricket category.", path: "/blog" });

export default async function CategoriesPage() {
  const [all, counts] = await Promise.all([activeCategories(), categoryCounts()]);
  const cats = categoriesOfType(all, "cricket");
  return (
    <>
      <PageHeader eyebrow="Explore" title="Categories" description="Every story, organised the way fans follow the game." />
      <Container className="py-8 sm:py-12">
        {cats.length === 0 ? (
          <EmptyState title="No categories yet" />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cats.map((c, i) => (
              <li key={c.id}>
                <Link href={`/category/${c.slug}`} className="group relative flex h-full min-h-40 flex-col justify-between overflow-hidden rounded-3xl bg-card p-6 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50">
                  <CricketPattern className="text-fg opacity-[0.04] transition group-hover:opacity-[0.08]" size={180 + i * 10} />
                  <span className="relative flex items-start justify-between gap-3">
                    <span className="font-display text-2xl leading-tight font-extrabold tracking-tight group-hover:text-brand-text">{c.name}</span>
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface transition group-hover:bg-brand group-hover:text-brand-fg">
                      <ArrowUpRight className="h-5 w-5" />
                    </span>
                  </span>
                  <span className="relative mt-6 flex items-end justify-between gap-3">
                    {c.description ? <span className="line-clamp-2 text-sm text-muted">{c.description}</span> : <span />}
                    <span className="shrink-0 rounded-full bg-brand/12 px-3 py-1 text-xs font-bold text-brand-text tabular-nums">{counts[c.id] ?? 0} stories</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </>
  );
}

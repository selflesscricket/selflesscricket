import Link from "next/link";
import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { archiveYears } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 3600;
export const metadata = pageMetadata({ title: "Archive by Year", description: "Every Selfless Cricket story, year by year.", path: "/year" });

export default async function YearIndexPage() {
  const years = await archiveYears();
  return (
    <>
      <PageHeader eyebrow="Archive" title="Archive by year" description="Travel back through every story we've published." />
      <Container className="py-8 sm:py-12">
        {years.length === 0 ? (
          <EmptyState title="No stories yet" />
        ) : (
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {years.map((y) => (
              <li key={y.year}>
                <Link href={`/year/${y.year}`} className="group block rounded-3xl bg-card p-6 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50">
                  <span className="text-outline block font-display text-5xl font-extrabold tabular-nums">{y.year}</span>
                  <span className="mt-3 inline-flex rounded-full bg-brand/12 px-3 py-1 text-xs font-bold text-brand-text">
                    {y.articles} {y.articles === 1 ? "story" : "stories"}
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

import { LeadStory, StoryRow } from "@/components/articles/article-card";
import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { bestStories } from "@/features/articles/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 600;
export const metadata = pageMetadata({ title: "Our Best Stories", description: "The most-read Selfless Cricket stories of all time.", path: "/best-stories" });

export default async function BestStoriesPage() {
  const items = await bestStories(30);
  const [top, ...rest] = items;
  return (
    <>
      <PageHeader eyebrow="Readers' choice" title="Our best stories" description="Ranked by real reader views, all time." />
      <Container className="py-8 sm:py-12">
        {!top ? (
          <EmptyState title="No rankings yet">Stories appear here once readers start viewing them.</EmptyState>
        ) : (
          <div className="space-y-6">
            <LeadStory a={top} />
            <ol className="grid gap-1 rounded-3xl bg-card p-2 shadow-card ring-1 ring-border/60 sm:p-3 md:grid-cols-2" start={2}>
              {rest.map((a, i) => (
                <li key={a.id}>
                  <StoryRow a={a} rank={i + 2} />
                </li>
              ))}
            </ol>
          </div>
        )}
      </Container>
    </>
  );
}

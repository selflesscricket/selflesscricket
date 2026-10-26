import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { tagsInGroup } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 900;
export const metadata = pageMetadata({ title: "Region", description: "Political news by state and region.", path: "/regions" });

/** Tags marked as "region" in Admin → Website → Tags; each opens its tag page with every related story. */
export default async function Page() {
  const items = await tagsInGroup("region");
  return (
    <>
      <PageHeader eyebrow="Browse" title="Region" description="Political news by state and region." />
      <Container className="py-8 sm:py-12">
        {items.length ? (
          <EntityDirectory hrefPrefix="/tag/" items={items.map((t) => ({ ...t, media: null }))} />
        ) : (
          <EmptyState title="No regions listed yet">They&apos;ll appear here as stories are tagged.</EmptyState>
        )}
      </Container>
    </>
  );
}

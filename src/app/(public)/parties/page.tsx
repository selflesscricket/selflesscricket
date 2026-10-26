import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { tagsInGroup } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 900;
export const metadata = pageMetadata({ title: "Parties", description: "Stories about political parties.", path: "/parties" });

/** Tags marked as "party" in Admin → Website → Tags; each opens its tag page with every related story. */
export default async function Page() {
  const items = await tagsInGroup("party");
  return (
    <>
      <PageHeader eyebrow="Browse" title="Parties" description="Stories about political parties." />
      <Container className="py-8 sm:py-12">
        {items.length ? (
          <EntityDirectory hrefPrefix="/tag/" items={items.map((t) => ({ ...t, media: null }))} />
        ) : (
          <EmptyState title="No parties listed yet">They&apos;ll appear here as stories are tagged.</EmptyState>
        )}
      </Container>
    </>
  );
}

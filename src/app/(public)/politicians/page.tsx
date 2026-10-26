import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { tagsInGroup } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 900;
export const metadata = pageMetadata({ title: "Politicians", description: "Stories about the leaders and politicians in the news.", path: "/politicians" });

/** Tags marked as "politician" in Admin → Website → Tags; each opens its tag page with every related story. */
export default async function Page() {
  const items = await tagsInGroup("politician");
  return (
    <>
      <PageHeader eyebrow="Browse" title="Politicians" description="Stories about the leaders and politicians in the news." />
      <Container className="py-8 sm:py-12">
        {items.length ? (
          <EntityDirectory hrefPrefix="/tag/" items={items.map((t) => ({ ...t, media: null }))} />
        ) : (
          <EmptyState title="No politicians listed yet">They&apos;ll appear here as stories are tagged.</EmptyState>
        )}
      </Container>
    </>
  );
}

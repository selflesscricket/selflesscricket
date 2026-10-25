import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { listTournaments } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";
import { FORMATS } from "@/types/content";

export const revalidate = 600;
export const metadata = pageMetadata({ title: "Tournaments", description: "World Cups, leagues and domestic competitions.", path: "/tournaments" });

export default async function TournamentsPage() {
  const tournaments = await listTournaments();
  return (
    <>
      <PageHeader eyebrow="Browse" title="Tournaments" />
      <Container className="py-8 sm:py-12">
      {tournaments.length ? (
        <EntityDirectory
          hrefPrefix="/tournament/"
          items={tournaments.map((t) => ({ id: t.id, name: t.name, slug: t.slug, media: t.logo, sub: FORMATS.find((f) => f.value === t.cricket_format)?.label }))}
        />
      ) : (
        <EmptyState title="No tournaments yet" />
      )}
    </Container>
    </>
  );
}

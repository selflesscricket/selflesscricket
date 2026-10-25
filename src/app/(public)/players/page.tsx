import { Container, EmptyState, PageHeader } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { listPlayers } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 600;
export const metadata = pageMetadata({ title: "Players", description: "News and stories about the players fans follow most.", path: "/players" });

export default async function PlayersPage() {
  const players = await listPlayers();
  return (
    <>
      <PageHeader eyebrow="Browse" title="Players" />
      <Container className="py-8 sm:py-12">
      {players.length ? (
        <EntityDirectory hrefPrefix="/player/" items={players.map((p) => ({ id: p.id, name: p.name, slug: p.slug, media: p.photo, sub: p.team?.name ?? p.role }))} />
      ) : (
        <EmptyState title="No players yet" />
      )}
    </Container>
    </>
  );
}

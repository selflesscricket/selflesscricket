import type { Metadata } from "next";
import Link from "@/components/ui/site-link";
import { notFound } from "next/navigation";
import { Container, SectionHeading } from "@/components/articles/bits";
import { EntityHeader, FactList } from "@/components/articles/entity";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { playerBySlug } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await playerBySlug((await params).slug);
  if (!p) return {};
  return pageMetadata({ title: p.name, description: p.bio ?? `Latest news and stories about ${p.name}.`, path: `/player/${p.slug}`, image: p.photo?.url });
}

export default async function PlayerPage({ params, searchParams }: Props) {
  const player = await playerBySlug((await params).slug);
  if (!player) notFound();
  return (
    <>
      <EntityHeader eyebrow="Player" name={player.name} media={player.photo}>
        <FactList
          facts={[
            { label: "Team", value: player.team && <Link href={`/team/${player.team.slug}`} className="hover:underline">{player.team.name}</Link> },
            { label: "Role", value: player.role },
            { label: "Batting", value: player.batting_style },
            { label: "Bowling", value: player.bowling_style },
          ]}
        />
        {player.bio && <p className="max-w-2xl text-white/70">{player.bio}</p>}
      </EntityHeader>
      <Container className="py-8 sm:py-12">
        <SectionHeading title={`Stories on ${player.name}`} />
        <ArticleListing scope={{ kind: "player", id: player.id }} filters={parseFilters(await searchParams)} basePath={`/player/${player.slug}`} />
      </Container>
    </>
  );
}

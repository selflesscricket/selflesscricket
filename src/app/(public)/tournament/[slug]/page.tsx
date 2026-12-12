import type { Metadata } from "next";
import Link from "@/components/ui/site-link";
import { notFound } from "next/navigation";
import { Container, SectionHeading } from "@/components/articles/bits";
import { EntityHeader, FactList } from "@/components/articles/entity";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { tournamentBySlug } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";
import { FORMATS } from "@/types/content";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await tournamentBySlug((await params).slug);
  if (!t) return {};
  return pageMetadata({ title: t.name, description: t.description ?? `${t.name} news, reactions and stories.`, path: `/tournament/${t.slug}`, image: t.logo?.url });
}

export default async function TournamentPage({ params, searchParams }: Props) {
  const t = await tournamentBySlug((await params).slug);
  if (!t) notFound();
  const teams = t.tournament_teams.map((x) => x.team).filter(Boolean);
  return (
    <>
      <EntityHeader eyebrow="Tournament" name={t.name} media={t.logo}>
        <FactList facts={[{ label: "Format", value: FORMATS.find((f) => f.value === t.cricket_format)?.label }]} />
        {t.description && <p className="max-w-2xl text-white/70">{t.description}</p>}
        {teams.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {teams.map((team) => (
              <Link key={team.slug} href={`/team/${team.slug}`} className="inline-flex h-9 items-center rounded-full bg-white/[0.08] px-4 text-sm font-semibold ring-1 ring-white/15 hover:bg-white hover:text-black">
                {team.name}
              </Link>
            ))}
          </div>
        )}
      </EntityHeader>
      <Container className="py-8 sm:py-12">
        <SectionHeading title={`${t.name} stories`} />
        <ArticleListing scope={{ kind: "tournament", id: t.id }} filters={parseFilters(await searchParams)} basePath={`/tournament/${t.slug}`} />
      </Container>
    </>
  );
}

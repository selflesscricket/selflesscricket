import type { Metadata } from "next";
import Link from "@/components/ui/site-link";
import { notFound } from "next/navigation";
import { Container, SectionHeading } from "@/components/articles/bits";
import { EntityHeader } from "@/components/articles/entity";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { teamBySlug } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await teamBySlug((await params).slug);
  if (!t) return {};
  return pageMetadata({ title: t.name, description: t.description ?? `Latest ${t.name} cricket news and stories.`, path: `/team/${t.slug}`, image: t.logo?.url });
}

const chip = "inline-flex h-9 items-center rounded-full bg-white/[0.08] px-4 text-sm font-semibold ring-1 ring-white/15 hover:bg-white hover:text-black";

export default async function TeamPage({ params, searchParams }: Props) {
  const team = await teamBySlug((await params).slug);
  if (!team) notFound();
  const tournaments = team.tournament_teams.map((t) => t.tournament).filter(Boolean);
  return (
    <>
      <EntityHeader eyebrow={team.kind === "franchise" ? "Franchise" : team.kind === "domestic" ? "Domestic team" : "International team"} name={team.name} media={team.logo}>
        {team.description && <p className="max-w-2xl text-white/70">{team.description}</p>}
        {(team.players.length > 0 || tournaments.length > 0) && (
          <div className="flex flex-wrap gap-2 pt-1">
            {team.players.map((p) => <Link key={p.id} href={`/player/${p.slug}`} className={chip}>{p.name}</Link>)}
            {tournaments.map((t) => <Link key={t.slug} href={`/tournament/${t.slug}`} className={chip}>🏆 {t.name}</Link>)}
          </div>
        )}
      </EntityHeader>
      <Container className="py-8 sm:py-12">
        <SectionHeading title={`${team.name} stories`} />
        <ArticleListing scope={{ kind: "team", id: team.id }} filters={parseFilters(await searchParams)} basePath={`/team/${team.slug}`} />
      </Container>
    </>
  );
}

import { Container, EmptyState, PageHeader, SectionHeading } from "@/components/articles/bits";
import { EntityDirectory } from "@/components/articles/entity";
import { listTeams, type Team } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 600;
export const metadata = pageMetadata({ title: "Teams", description: "International sides, franchises and domestic teams.", path: "/teams" });

const GROUPS: { kind: Team["kind"]; title: string }[] = [
  { kind: "international", title: "International" },
  { kind: "franchise", title: "Franchises" },
  { kind: "domestic", title: "Domestic" },
];

export default async function TeamsPage() {
  const teams = await listTeams();
  return (
    <>
      <PageHeader eyebrow="Browse" title="Teams" />
      <Container className="py-8 sm:py-12">
      {teams.length === 0 && <EmptyState title="No teams yet" />}
      <div className="space-y-12">
        {GROUPS.map((g) => {
          const items = teams.filter((t) => t.kind === g.kind);
          if (!items.length) return null;
          return (
            <section key={g.kind}>
              <SectionHeading title={g.title} />
              <EntityDirectory hrefPrefix="/team/" items={items.map((t) => ({ id: t.id, name: t.name, slug: t.slug, media: t.logo, sub: t.short_name }))} />
            </section>
          );
        })}
      </div>
    </Container>
    </>
  );
}

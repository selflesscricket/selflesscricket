import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Tournaments" };

export default async function TournamentsAdminPage() {
  const [{ data }, { data: teams }] = await Promise.all([
    db().from("tournaments").select("*, logo:media(id, url, alt, width, height, provider), tournament_teams(team_id)").order("name"),
    db().from("teams").select("id, name").order("name"),
  ]);
  type Row = Record<string, unknown> & { id: string; name: string; slug: string; tournament_teams: { team_id: string }[] };
  const items = ((data ?? []) as Row[]).map((t) => ({ ...t, team_ids: t.tournament_teams.map((x) => x.team_id) }));
  return (
    <>
      <AdminHeader title="Tournaments" />
      <EntityManager
        kind="tournaments"
        singular="Tournament"
        publicPrefix="/tournament/"
        items={items}
        fields={[
          { name: "cricket_format", label: "Format", type: "select", options: [{ value: "", label: "Mixed / not set" }, { value: "test", label: "Test" }, { value: "odi", label: "ODI" }, { value: "t20", label: "T20" }] },
          { name: "team_ids", label: "Teams", type: "multiselect", options: ((teams ?? []) as { id: string; name: string }[]).map((t) => ({ value: t.id, label: t.name })) },
          { name: "logo_id", label: "Logo", type: "media", mediaKey: "logo" },
          { name: "description", label: "Description", type: "textarea" },
        ]}
      />
    </>
  );
}

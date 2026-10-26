import { EntityManager } from "@/components/admin/entity-manager";
import { AdminHeader } from "@/components/admin/ui";
import { linkCounts } from "@/features/taxonomy/link-counts";
import { db } from "@/lib/supabase/server";

export const metadata = { title: "Players" };

export default async function PlayersAdminPage() {
  const [{ data }, { data: teams }, counts] = await Promise.all([
    db().from("players").select("*, photo:media(id, url, alt, width, height, provider)").order("name"),
    db().from("teams").select("id, name").order("name"),
    linkCounts("article_players", "player_id"),
  ]);
  return (
    <>
      <AdminHeader title="Players" description="Player pages list every story the player is tagged in." />
      <EntityManager
        kind="players"
        singular="Player"
        publicPrefix="/player/"
        counts={counts}
        items={data ?? []}
        fields={[
          { name: "photo_id", label: "Photo", type: "media", mediaKey: "photo" },
          { name: "team_id", label: "Team", type: "select", options: [{ value: "", label: "No team" }, ...((teams ?? []) as { id: string; name: string }[]).map((t) => ({ value: t.id, label: t.name }))] },
          { name: "role", label: "Role", type: "text", hint: "e.g. Batter, All-rounder" },
          { name: "batting_style", label: "Batting style", type: "text" },
          { name: "bowling_style", label: "Bowling style", type: "text" },
          { name: "bio", label: "Short biography", type: "textarea" },
        ]}
      />
    </>
  );
}

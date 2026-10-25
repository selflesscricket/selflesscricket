import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { MenusForm } from "./menus-form";

export const metadata = { title: "Menus & links" };

export default async function MenusPage() {
  const { navigation } = await getSettings();
  return (
    <>
      <AdminHeader title="Menus & links" description="Links in the top menu, the Browse menu and the footer. Categories are added to menus automatically." />
      <MenusForm initial={navigation} />
    </>
  );
}

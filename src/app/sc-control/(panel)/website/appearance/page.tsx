import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { AppearanceForm } from "./appearance-form";

export const metadata = { title: "Appearance" };

export default async function AppearancePage() {
  const { appearance } = await getSettings();
  return (
    <>
      <AdminHeader title="Appearance" description="Choose the brand color used for buttons, links, highlights and the logo across the website and this admin." />
      <AppearanceForm saved={appearance.primary} />
    </>
  );
}

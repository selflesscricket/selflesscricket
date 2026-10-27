import { AdminHeader } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { ContentForm } from "./content-form";

export const metadata = { title: "Page text" };

export default async function ContentPage() {
  const { content } = await getSettings();
  return (
    <>
      <AdminHeader title="Page text" description="All the wording on the homepage, About page, footer (including the Information pages) and policies. Articles are edited under Articles." />
      <ContentForm initial={content} />
    </>
  );
}

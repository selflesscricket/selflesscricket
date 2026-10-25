import { AdminHeader, Notice } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { AboutForm } from "./about-form";

export const metadata = { title: "About figures" };

export default async function AboutFiguresPage() {
  const { about } = await getSettings();
  return (
    <>
      <AdminHeader title="About figures" description="Audience numbers and brand collaborators shown on the homepage and About page." />
      <div className="mb-5">
        <Notice tone="warning">These figures are shown publicly as facts. Keep them current and only list brands you have permission to name.</Notice>
      </div>
      <AboutForm initial={about} />
    </>
  );
}

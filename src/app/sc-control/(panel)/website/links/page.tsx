import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";

export const metadata = { title: "Social & contact links" };

export default async function LinksPage() {
  const { social } = await getSettings();
  return (
    <>
      <AdminHeader title="Social & contact links" description="Shown in the footer, on the About and Contact pages, and in search-engine data. Leave a field empty to hide it." />
      <Panel>
        <SettingsForm
          settingKey="social"
          initial={social}
          fields={[
            { name: "email", label: "Public contact email", type: "email" },
            { name: "legalEmail", label: "Legal queries email", type: "email" },
            { name: "x", label: "X (Twitter)", type: "url", placeholder: "https://x.com/…" },
            { name: "instagram", label: "Instagram", type: "url" },
            { name: "threads", label: "Threads", type: "url" },
            { name: "youtube", label: "YouTube", type: "url" },
            { name: "facebook", label: "Facebook", type: "url" },
          ]}
        />
      </Panel>
    </>
  );
}

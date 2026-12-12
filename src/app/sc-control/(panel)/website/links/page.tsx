import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { SOCIAL_SUBDOMAINS } from "@/lib/social-subdomains";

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
            { name: "whatsapp", label: "WhatsApp", type: "url", placeholder: "https://whatsapp.com/channel/…", hint: "Channel or chat link (e.g. https://wa.me/91…)." },
          ]}
        />
      </Panel>
      <Panel className="mt-6" title="Short addresses" description="Each one forwards to the link saved above, so changing a link here updates it too. They work once the subdomains are set up in DNS and Netlify.">
        <ul className="space-y-1 text-sm">
          {SOCIAL_SUBDOMAINS.map((n) => (
            <li key={n}>
              <span className="font-medium">{n}.selflesscricket.com</span>
              <span className="text-muted"> → {social[n] || "not set (goes to the homepage)"}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}

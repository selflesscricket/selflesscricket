import { SettingsForm, type SettingsField } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { SOCIAL_SUBDOMAINS } from "@/lib/social-subdomains";

export const metadata = { title: "Social & contact links" };

const NETWORKS: SettingsField[] = [
  { name: "x", label: "X (Twitter)", type: "url", placeholder: "https://x.com/…" },
  { name: "instagram", label: "Instagram", type: "url" },
  { name: "threads", label: "Threads", type: "url" },
  { name: "youtube", label: "YouTube", type: "url" },
  { name: "facebook", label: "Facebook", type: "url" },
  { name: "whatsapp", label: "WhatsApp", type: "url", placeholder: "https://whatsapp.com/channel/…", hint: "Channel or chat link (e.g. https://wa.me/91…)." },
  { name: "telegram", label: "Telegram", type: "url", placeholder: "https://t.me/…", hint: "Channel or group link." },
];

export default async function LinksPage() {
  const { social } = await getSettings();
  return (
    <>
      <AdminHeader title="Social & contact links" description="Shown in the footer, header menu, homepage, About and Contact pages. Turn a link off to hide it from the site (its short address keeps working); an empty link is hidden too." />
      <Panel>
        <SettingsForm
          settingKey="social"
          initial={social}
          fields={[
            { name: "email", label: "Public contact email", type: "email" },
            { name: "legalEmail", label: "Legal queries email", type: "email" },
            // Each profile link has an on/off switch beside it: whether the site shows it.
            ...NETWORKS.map((f): SettingsField => ({ ...f, toggle: { name: `show.${f.name}`, label: `Show ${f.label} on the site` } })),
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

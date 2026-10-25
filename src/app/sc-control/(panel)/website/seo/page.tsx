import { SettingsForm } from "@/components/admin/settings-form";
import { AdminHeader, Panel } from "@/components/admin/ui";
import { getSettings } from "@/features/settings/queries";
import { siteUrl } from "@/lib/seo";

export const metadata = { title: "SEO defaults" };

export default async function SeoPage() {
  const { seo } = await getSettings();
  return (
    <>
      <AdminHeader title="SEO defaults" description="Used wherever a page doesn't have its own title or description. Each article can override these in its editor." />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Panel>
          <SettingsForm
            settingKey="seo"
            initial={seo}
            fields={[
              { name: "siteTitle", label: "Website name" },
              { name: "titleSuffix", label: "Added after page titles", hint: "e.g. “Story headline | Selfless Cricket”" },
              { name: "description", label: "Default description", type: "textarea", hint: "About 150 characters." },
              { name: "twitterHandle", label: "X handle for share cards", placeholder: "@selflesscricket" },
              { name: "defaultImage", label: "Default sharing image URL (optional)", type: "url", hint: "Otherwise the generated Selfless Cricket card is used." },
            ]}
          />
        </Panel>
        <Panel title="Automatic">
          <ul className="space-y-2 text-sm text-muted">
            <li>Sitemap: <a className="text-brand-text" href="/sitemap.xml" target="_blank">{siteUrl()}/sitemap.xml</a> — updates hourly, live articles only.</li>
            <li>robots.txt: search engines are allowed only when SITE_ENV=production, so staging is never indexed.</li>
            <li>News article and breadcrumb structured data are added to every story.</li>
            <li>Drafts, previews, search results and the admin are never indexed.</li>
          </ul>
        </Panel>
      </div>
    </>
  );
}

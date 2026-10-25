import type { ReactNode } from "react";
import { Container, PageHeader } from "@/components/articles/bits";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;
export const metadata = pageMetadata({ title: "Privacy Policy", description: "How Selfless Cricket collects, uses and protects information.", path: "/privacy-policy" });

/**
 * Renders the policy text stored in settings ("## " heading, "- " bullet, blank line = new paragraph).
 * Plain text in, React elements out — no HTML from the database is injected.
 */
function renderPolicy(text: string): ReactNode[] {
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block, i) => {
      if (block.startsWith("## ")) return <h2 key={i}>{block.slice(3)}</h2>;
      const lines = block.split("\n");
      if (lines.every((l) => l.trim().startsWith("- "))) {
        return (
          <ul key={i}>
            {lines.map((l, j) => (
              <li key={j}>{l.trim().slice(2)}</li>
            ))}
          </ul>
        );
      }
      return <p key={i}>{block}</p>;
    });
}

export default async function PrivacyPage() {
  const { content, social } = await getSettings();
  return (
    <>
      <PageHeader title="Privacy Policy" description={content.privacyUpdated ? `Last updated: ${content.privacyUpdated}` : null} />
      <Container className="py-8 sm:py-12">
        <div className="prose-article max-w-3xl [&_h2]:mt-10">
          {renderPolicy(content.privacyBody)}
          {social.email && (
            <p>
              Contact: <a href={`mailto:${social.email}`}>{social.email}</a>
            </p>
          )}
        </div>
      </Container>
    </>
  );
}

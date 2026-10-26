import { Container, PageHeader } from "@/components/articles/bits";
import { PlainText } from "@/components/articles/plain-text";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;
export const metadata = pageMetadata({ title: "Privacy Policy", description: "How Selfless Cricket collects, uses and protects information.", path: "/privacy-policy" });

export default async function PrivacyPage() {
  const { content, social } = await getSettings();
  return (
    <>
      <PageHeader title="Privacy Policy" description={content.privacyUpdated ? `Last updated: ${content.privacyUpdated}` : null} />
      <Container className="py-8 sm:py-12">
        <div className="prose-article max-w-3xl [&_h2]:mt-10">
          <PlainText text={content.privacyBody} />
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

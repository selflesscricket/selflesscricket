import { Container, PageHeader } from "@/components/articles/bits";
import { PlainText } from "@/components/articles/plain-text";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;
export const metadata = pageMetadata({ title: "Copyright", description: "Copyright information for content on Selfless Cricket.", path: "/copyright" });

/** Text from Admin → Website → Page text. */
export default async function Page() {
  const { content, social } = await getSettings();
  return (
    <>
      <PageHeader eyebrow="Legal" title="Copyright" />
      <Container className="py-8 sm:py-12">
        <div className="prose-article max-w-3xl [&_h2]:mt-10">
          <PlainText text={content.copyrightBody} />
          {(social.legalEmail || social.email) && (
            <p>
              Contact: <a href={`mailto:${social.legalEmail || social.email}`}>{social.legalEmail || social.email}</a>
            </p>
          )}
        </div>
      </Container>
    </>
  );
}

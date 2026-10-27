import { Container, PageHeader } from "@/components/articles/bits";
import { PlainText } from "@/components/articles/plain-text";
import { getSettings } from "@/features/settings/queries";
import type { InfoPage } from "@/lib/info-pages";
import { pageMetadata } from "@/lib/seo";

export const infoPageMetadata = (page: InfoPage) => pageMetadata({ title: page.title, description: page.description, path: page.href });

/** A footer "Information" page; its text comes from Admin → Website → Page text. */
export async function InfoPageView({ page }: { page: InfoPage }) {
  const { content, social } = await getSettings();
  return (
    <>
      <PageHeader eyebrow="Information" title={page.title} />
      <Container className="py-8 sm:py-12">
        <div className="prose-article max-w-3xl [&_h2]:mt-10">
          <PlainText text={content[page.key]} />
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

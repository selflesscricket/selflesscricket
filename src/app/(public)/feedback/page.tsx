import { Container, PageHeader } from "@/components/articles/bits";
import { ContactDetails } from "@/components/forms/contact-details";
import { InquiryForm } from "@/components/forms/inquiry-form";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Feedback", description: "Tell Selfless Cricket what you like and what we could do better.", path: "/feedback" });

/** Feedback arrives in Admin → Inquiries like any contact message. Same layout as the Contact page. */
export default async function FeedbackPage() {
  const { social } = await getSettings();
  return (
    <>
      <PageHeader eyebrow="We're listening" title="Feedback" description="Found a bug, have an idea, or want to tell us what you like? Send it here." />
      <Container className="py-8 sm:py-12">
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <InquiryForm initialKind="contact" />
          <ContactDetails social={social} />
        </div>
      </Container>
    </>
  );
}

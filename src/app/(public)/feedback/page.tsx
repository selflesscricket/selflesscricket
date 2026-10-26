import { Container, PageHeader } from "@/components/articles/bits";
import { InquiryForm } from "@/components/forms/inquiry-form";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Feedback", description: "Tell Selfless Cricket what you like and what we could do better.", path: "/feedback" });

/** Feedback arrives in Admin → Inquiries like any contact message. */
export default function FeedbackPage() {
  return (
    <>
      <PageHeader eyebrow="We're listening" title="Feedback" description="Found a bug, have an idea, or want to tell us what you like? Send it here." />
      <Container className="py-8 sm:py-12">
        <div className="max-w-2xl">
          <InquiryForm initialKind="contact" />
        </div>
      </Container>
    </>
  );
}

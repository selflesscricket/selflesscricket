import { Container, PageHeader } from "@/components/articles/bits";
import { ContactDetails } from "@/components/forms/contact-details";
import { InquiryForm } from "@/components/forms/inquiry-form";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({ title: "Contact & Work Inquiries", description: "Story tips, questions and brand collaborations.", path: "/contact" });

type Props = { searchParams: Promise<{ type?: string }> };

export default async function ContactPage({ searchParams }: Props) {
  const [{ type }, { social }] = await Promise.all([searchParams, getSettings()]);
  return (
    <>
      <PageHeader eyebrow="Get in touch" title="Contact us" description="Have a question, a story tip, or a work inquiry? Send us a message and we will get back to you." />
      <Container className="py-8 sm:py-12">
      <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <InquiryForm key={type ?? "contact"} initialKind={type === "work" ? "work" : "contact"} />
        <ContactDetails social={social} />
      </div>
    </Container>
    </>
  );
}

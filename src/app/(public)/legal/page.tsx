import { Mail, MessageSquare } from "lucide-react";
import Link from "next/link";
import { Container, PageHeader } from "@/components/articles/bits";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;
export const metadata = pageMetadata({ title: "Legal Inquiries", description: "How to contact Selfless Cricket about legal matters.", path: "/legal" });

export default async function LegalPage() {
  const { social } = await getSettings();
  const email = social.legalEmail || social.email;
  return (
    <>
      <PageHeader eyebrow="Legal" title="Legal Inquiries" description="For copyright, content removal, privacy or other legal matters." />
      <Container className="py-8 sm:py-12">
        <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
          {email && (
            <a href={`mailto:${email}`} className="group rounded-3xl bg-card p-5 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50">
              <Mail className="h-6 w-6 text-brand-text" />
              <p className="mt-3 font-display text-lg font-extrabold">Email our legal team</p>
              <p className="mt-1 text-sm break-all text-muted group-hover:text-brand-text">{email}</p>
            </a>
          )}
          <Link href="/contact" className="group rounded-3xl bg-card p-5 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50">
            <MessageSquare className="h-6 w-6 text-brand-text" />
            <p className="mt-3 font-display text-lg font-extrabold">Use the contact form</p>
            <p className="mt-1 text-sm text-muted group-hover:text-brand-text">Send us a message from the Contact page.</p>
          </Link>
        </div>
        <p className="mt-6 max-w-3xl text-sm text-muted">
          Please include the link to the page or story concerned and a short description of the issue. See also our{" "}
          <Link href="/terms" className="font-semibold text-brand-text hover:underline">Terms of Use</Link>,{" "}
          <Link href="/privacy-policy" className="font-semibold text-brand-text hover:underline">Privacy Policy</Link> and{" "}
          <Link href="/copyright" className="font-semibold text-brand-text hover:underline">Copyright</Link> pages.
        </p>
      </Container>
    </>
  );
}

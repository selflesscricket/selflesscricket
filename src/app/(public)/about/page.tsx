import { BadgeCheck, Scale, Users } from "lucide-react";
import { Container, SectionHeading } from "@/components/articles/bits";
import { socialLinks } from "@/components/branding/social-icons";
import { ContactDetails } from "@/components/forms/contact-details";
import { InquiryForm } from "@/components/forms/inquiry-form";
import { BrandTicker, Collaborators, Platforms, Stats } from "@/components/home/brand-hero";
import { Reveal } from "@/components/home/reveal";
import { CricketPattern } from "@/components/layout/cricket-pattern";
import { getSettings } from "@/features/settings/queries";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 3600;
export const metadata = pageMetadata({
  title: "About",
  description: "From a Rohit Sharma fanpage to one of cricket's largest news communities.",
  path: "/about",
});

// Icons for the values cards, in order; the text itself comes from Admin → Website → Page text.
const VALUE_ICONS = [Users, BadgeCheck, Scale];

export default async function AboutPage() {
  const { about, social, content } = await getSettings();
  const socials = socialLinks(social);
  return (
    <>
      <section className="relative isolate overflow-hidden bg-ink text-white">
        <CricketPattern className="text-white opacity-[0.05]" />
        <div className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brand opacity-25 blur-[120px]" />
        <BrandTicker content={content} />
        <div className="relative mx-auto max-w-3xl px-5 pt-8 pb-16 text-center sm:pb-20">
          <p className="mb-4 inline-flex rounded-full bg-brand/15 px-3 py-1 text-[0.75rem] font-bold tracking-[0.2em] uppercase ring-1 ring-brand/40">Our story</p>
          {content.aboutHeadline && <h1 className="font-display text-3xl leading-tight font-extrabold tracking-tight text-balance sm:text-5xl">{content.aboutHeadline}</h1>}
          {content.aboutParagraphs.length > 0 && (
            <div className="mt-6 space-y-4 text-base leading-relaxed text-white/70 sm:text-lg">
              {content.aboutParagraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
          )}
          {socials.length > 0 && (
            <div className="mt-8 flex justify-center gap-3">
              {socials.map(({ key, href, label, Icon }) => (
                <a key={key} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-black transition hover:scale-110 hover:bg-brand hover:text-brand-fg">
                  <Icon className="h-[18px] w-[18px]" />
                </a>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="relative overflow-hidden py-16 sm:py-20">
        <CricketPattern className="text-fg opacity-[0.035]" size={260} />
        <Container className="relative">
          <SectionHeading title="How we got here" eyebrow="Timeline" />
          <ol className="relative grid gap-4 md:grid-cols-5">
            {content.timeline.map((t, i) => (
              <li key={t.year}>
                <Reveal delay={i * 90} className="h-full">
                  <div className="h-full rounded-3xl bg-card p-5 shadow-card ring-1 ring-border/60">
                    <span className="inline-flex rounded-full bg-brand px-3 py-1 font-display text-sm font-extrabold text-brand-fg tabular-nums">{t.year}</span>
                    <p className="mt-3 text-sm leading-relaxed text-muted">{t.text}</p>
                  </div>
                </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="pb-16 sm:pb-20">
        <Container>
          <SectionHeading title="What we stand for" eyebrow="Values" />
          <div className="grid gap-4 md:grid-cols-3">
            {content.values.map((v, i) => {
              const Icon = VALUE_ICONS[i % VALUE_ICONS.length];
              return (
              <Reveal key={v.title} delay={i * 100}>
                <div className="group h-full rounded-3xl bg-card p-6 shadow-card ring-1 ring-border/60 transition hover:-translate-y-1 hover:ring-brand/50">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand/12 text-brand-text transition group-hover:bg-brand group-hover:text-brand-fg">
                    <Icon className="h-6 w-6" />
                  </span>
                  <h3 className="mt-4 font-display text-xl font-extrabold">{v.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{v.text}</p>
                </div>
              </Reveal>
              );
            })}
          </div>
        </Container>
      </section>

      <Platforms about={about} social={social} />
      <Stats about={about} />
      <Collaborators brands={about.collaborators} title="Proudly collaborated with" />

      <section id="contact" className="scroll-mt-24 pb-8">
        <Container>
          <SectionHeading title="Get in touch" eyebrow="Contact" />
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <InquiryForm />
            <ContactDetails social={social} />
          </div>
        </Container>
      </section>
    </>
  );
}

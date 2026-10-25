import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container, PageHeader } from "@/components/articles/bits";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { tagBySlug } from "@/features/taxonomy/queries";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await tagBySlug((await params).slug);
  return t ? pageMetadata({ title: `#${t.name}`, description: `Stories tagged ${t.name}.`, path: `/tag/${t.slug}` }) : {};
}

export default async function TagPage({ params, searchParams }: Props) {
  const tag = await tagBySlug((await params).slug);
  if (!tag) notFound();
  return (
    <>
      <PageHeader eyebrow="Tag" title={`#${tag.name}`} />
      <Container className="py-8 sm:py-12">
      <ArticleListing scope={{ kind: "tag", id: tag.id }} filters={parseFilters(await searchParams)} basePath={`/tag/${tag.slug}`} />
    </Container>
    </>
  );
}

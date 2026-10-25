import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container, PageHeader } from "@/components/articles/bits";
import { ArticleListing } from "@/components/articles/listing";
import { parseFilters } from "@/features/articles/filters";
import { pageMetadata } from "@/lib/seo";

type Props = { params: Promise<{ year: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

function parseYear(raw: string): number | null {
  const y = Number(raw);
  return /^\d{4}$/.test(raw) && y >= 2000 && y <= new Date().getFullYear() + 1 ? y : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const y = parseYear((await params).year);
  return y ? pageMetadata({ title: `${y} Archive`, description: `Every Selfless Cricket story from ${y}.`, path: `/year/${y}` }) : {};
}

export default async function YearPage({ params, searchParams }: Props) {
  const year = parseYear((await params).year);
  if (!year) notFound();
  return (
    <>
      <PageHeader eyebrow="Archive" title={`${year} Archive`} />
      <Container className="py-8 sm:py-12">
      <ArticleListing scope={{ kind: "year", year }} filters={parseFilters(await searchParams)} basePath={`/year/${year}`} />
    </Container>
    </>
  );
}

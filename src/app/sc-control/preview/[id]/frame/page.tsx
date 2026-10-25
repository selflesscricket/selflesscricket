import { notFound } from "next/navigation";
import { z } from "zod";
import { ArticleView } from "@/components/articles/article-view";
import { Container } from "@/components/articles/bits";
import { getArticleForPreview } from "@/features/articles/queries";
import { getSettings } from "@/features/settings/queries";
import { requireAdmin } from "@/lib/auth/session";

export const metadata = { title: "Preview", robots: { index: false, follow: false } };

/** The article exactly as readers will see it, at any status. Admin only. */
export default async function PreviewFramePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const [article, settings] = await Promise.all([getArticleForPreview(id.data), getSettings()]);
  if (!article) notFound();
  const withDate = { ...article, published_at: article.published_at ?? new Date().toISOString() };
  return (
    <Container className="py-8">
      <ArticleView
        article={withDate}
        comments={[]}
        ads={{ ...settings.ads, enabled: false }}
        breadcrumbs={[{ name: "Home", path: "/" }, ...(article.category ? [{ name: article.category.name, path: `/category/${article.category.slug}` }] : []), { name: article.title, path: "#" }]}
        preview
      />
    </Container>
  );
}

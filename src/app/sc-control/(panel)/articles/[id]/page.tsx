import { notFound } from "next/navigation";
import { z } from "zod";
import { ArticleEditor } from "@/components/admin/editor/article-editor";
import { editorArticle, editorOptions } from "@/features/articles/admin-queries";

export const metadata = { title: "Edit article" };
// Copying a post's photos and videos to Cloudinary can take a while.
export const maxDuration = 60;

export default async function EditArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const [article, options] = await Promise.all([editorArticle(id.data), editorOptions()]);
  if (!article) notFound();
  // key forces a fresh editor when navigating between articles.
  return <ArticleEditor key={article.id} article={article} options={options} />;
}

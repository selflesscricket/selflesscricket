import { ArticleEditor } from "@/components/admin/editor/article-editor";
import { editorOptions } from "@/features/articles/admin-queries";

export const metadata = { title: "Create article" };
// Copying a post's photos and videos to Cloudinary can take a while.
export const maxDuration = 60;

export default async function NewArticlePage() {
  return <ArticleEditor article={null} options={await editorOptions()} />;
}

import { AdminHeader } from "@/components/admin/ui";
import { XModeToggle } from "@/components/admin/x-mode-toggle";
import { accountStatusAction, xTokenStatus } from "@/features/x-import/actions";
import { getSettings } from "@/features/settings/queries";
import { editorOptions } from "@/features/articles/admin-queries";
import { ImportX } from "./import-x";
import { X_ACCOUNT_IMPORT_ENABLED } from "@/features/x-import/config";

export const metadata = { title: "Post from X" };
// Copying a post's photos and videos to Cloudinary can take a while.
export const maxDuration = 60;

export default async function ImportXPage() {
  // Categories come from the (uncached) editor options, so a category added or renamed a moment ago shows up here.
  const [{ xImport }, status, token, options] = await Promise.all([getSettings(), accountStatusAction(), xTokenStatus(), editorOptions()]);
  const categories = options.categories;
  return (
    <>
      <AdminHeader
        title="Post from X"
        description={X_ACCOUNT_IMPORT_ENABLED ? "Pick posts from your X account and publish them as stories." : "Paste an X post link to publish it as a story."}
      />
      <div className="mb-5">
        <XModeToggle initial={xImport.storePosts} />
      </div>
      <ImportX
        account={xImport.account}
        token={token}
        categories={categories.map((c) => ({ id: c.id, name: c.name, article_type: c.article_type ?? "cricket" }))}
        pickers={{ players: options.players, teams: options.teams, tagGroups: options.tagGroups }}
        defaultCategoryId={xImport.defaultCategoryId}
        storePosts={xImport.storePosts}
        checkedAt={status.checkedAt}
        moreOlder={status.moreOlder}
      />
    </>
  );
}

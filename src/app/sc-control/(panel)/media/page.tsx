import { AdminHeader, Notice } from "@/components/admin/ui";
import { integrations } from "@/lib/env";
import { MediaLibrary } from "./media-library";

export const metadata = { title: "Media" };

export default function MediaPage() {
  return (
    <>
      <AdminHeader title="Media" description="Images used across the website. Good descriptions (alt text) help readers using screen readers and search engines." />
      {!integrations.cloudinary() && (
        <div className="mb-5">
          <Notice tone="info">Images are stored in your Supabase Storage bucket. Once Cloudinary is connected, new uploads go there automatically.</Notice>
        </div>
      )}
      <MediaLibrary />
    </>
  );
}

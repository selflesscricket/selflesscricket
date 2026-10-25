import { notFound, permanentRedirect, redirect } from "next/navigation";
import { findRedirect } from "@/features/articles/queries";

/**
 * Catch-all for paths no other route handles: honours the admin-managed redirects table,
 * otherwise returns a real 404 (the old site served the homepage with HTTP 200 for unknown URLs).
 */
export default async function CatchAll({ params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  const from = `/${path.map(decodeURIComponent).join("/")}`.replace(/\/+$/, "");
  const r = await findRedirect(from).catch(() => null);
  if (r) {
    if (r.status_code === 301 || r.status_code === 308) permanentRedirect(r.to_path);
    redirect(r.to_path);
  }
  notFound();
}

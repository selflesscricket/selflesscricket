/**
 * The only hosts the server will fetch media from (X's image and video CDNs). Everything that downloads
 * or asks Cloudinary to download a remote file goes through this check, so a crafted URL can never make
 * the server reach localhost, private networks, cloud metadata endpoints or arbitrary sites (SSRF).
 */
const IMAGE_HOSTS = new Set(["pbs.twimg.com"]);
const VIDEO_HOSTS = new Set(["video.twimg.com"]);

function allowed(raw: string, hosts: Set<string>): URL | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
  return hosts.has(url.hostname.toLowerCase()) ? url : null;
}

export function assertRemoteImageUrl(raw: string): string {
  const url = allowed(raw, IMAGE_HOSTS);
  if (!url) throw new Error("Images can only be imported from X.");
  return url.toString();
}

export function assertRemoteVideoUrl(raw: string): string {
  const url = allowed(raw, VIDEO_HOSTS);
  if (!url) throw new Error("Videos can only be imported from X.");
  return url.toString();
}

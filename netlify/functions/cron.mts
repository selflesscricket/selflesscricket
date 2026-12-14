/**
 * Netlify scheduled function: the Netlify version of the Vercel cron in vercel.json. Every hour it calls
 * /api/cron, which publishes scheduled stories, refreshes Trending and cleans up expired sign-in data.
 * Hourly, not every 15 minutes: each run keeps two functions busy for ~4 s (billed even with no visitors), and
 * a scheduled story then goes live within the hour (this run clears the cached pages when it does).
 */
export default async function cron() {
  const base = process.env.URL; // the site's main address, set by Netlify
  const secret = process.env.CRON_SECRET;
  if (!base || !secret) {
    console.error("cron: URL or CRON_SECRET is not set");
    return new Response("Not configured", { status: 500 });
  }
  const res = await fetch(`${base}/api/cron`, { headers: { authorization: `Bearer ${secret}` } });
  if (!res.ok) console.error("cron: /api/cron answered", res.status);
  return new Response(null, { status: res.ok ? 200 : 502 });
}

export const config = { schedule: "0 * * * *" };

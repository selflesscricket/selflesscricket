# Cloudflare trial (branch `cloudflare-trial`)

A separate copy of the site on Cloudflare Workers, built by Cloudflare from this branch.
Netlify (branch `main`) and the domain are not affected.

**Cloudflare build settings** (Workers & Pages → Create → Import a repository → this repo):

- Production branch: `cloudflare-trial`
- Build command: `npx opennextjs-cloudflare build`
- Deploy command: `npx wrangler deploy`
- Variables (Settings → Variables and Secrets, and Build variables): the same values as Netlify,
  except `TRUST_NETLIFY` (leave it out). Set `NEXT_PUBLIC_SITE_URL` to the workers.dev address while testing.

**Differences from Netlify in this trial:**

- No server-side data cache is configured yet, so every page reads the database directly
  (Smart Placement runs the Worker near the database).
- Scheduled publishing (the 15-minute job) isn't set up on Cloudflare yet.
- The image-upload fallback (`sharp`) can't run on Workers; uploads use Cloudinary as normal.

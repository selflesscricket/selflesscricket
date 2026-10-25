# Selfless Cricket

**Cricket news, stats and stories — [selflesscricket.com](https://selflesscricket.com)**

Selfless Cricket is an independent cricket publication. It covers matches, players, teams and tournaments through
short reads, deep dives and posts pulled straight from X (Twitter), with the videos and photos playing right on the
site. Fans can read, search, like, comment and share without creating an account; a small editorial team runs
everything from a private control panel.

## What's on the site

**For readers**
- **Stories** with photos, a custom video player (±10 s, seek, mute, full screen) and embedded X posts
- **Browse** by category, player, team, tournament and year, plus best stories and trending
- **Instant search** across every story
- **Likes and comments** without signing up. Each browser has its own anonymous ID, so one person's likes and
  pending comments are never shown to anyone else
- **Contact and work-with-us** forms
- **Fast and mobile-first:** cached pages, light and dark themes, an installable icon, RSS feed and sitemap

**For the editorial team** (private panel at `/sc-control`)
- **Sign-in:** a 6-digit code sent by email (no passwords), only for emails on the team list
- **Story editor:** rich text, cover images, video uploads, X embeds, autosave and local backup, preview,
  scheduling and SEO fields
- **Import from X:** turns a post (with its photos and videos) into a draft story
- **Moderation and inbox:** approve or delete comments, and read contact messages
- **Website settings:** homepage sections, menus, categories, players, teams, tournaments, tags, redirects,
  appearance and SEO
- **Team access:** owners and editors, session list with remote sign-out, and a protected super owner
  who can't be removed

## Built with

| Area | Technology |
|---|---|
| App | [Next.js 15](https://nextjs.org) (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Database | [Supabase](https://supabase.com) Postgres, with row-level security on and every table closed to the public API |
| Media | [Cloudinary](https://cloudinary.com) (images and videos) |
| Email | [Resend](https://resend.com) (sign-in codes and contact notifications) |
| Editor | [Tiptap](https://tiptap.dev) |
| Validation and tests | Zod, Vitest |
| Hosting | [Netlify](https://netlify.com) or [Vercel](https://vercel.com), with a job every 15 minutes for scheduled stories |

## Running it locally

**Requirements:** Node.js 20+, plus a Supabase project. Resend, Cloudinary and an X API token are optional
locally; the related features show a clear message when they're missing.

```bash
npm install
cp .env.example .env.local    # then fill in the values (see below)
```

1. **Database:** in the Supabase SQL editor, run the files in `supabase/migrations/` in order.
2. **First admin:** `npm run admin:add -- you@example.com "Your Name" owner`
3. **Start:** `npm run dev`, then open http://localhost:3000. The panel is at http://localhost:3000/sc-control.

### Environment variables

All of them are listed in [.env.example](.env.example). Keep the real values in `.env.local`, which git
ignores, and in your hosting provider's settings. **Never commit them.**

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SITE_URL` | Public address of the site |
| `SITE_ENV` | `production` lets search engines index the site; anything else blocks them |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | Database (server-side only) |
| `AUTH_SECRET` | 32+ random characters for signing sessions and codes |
| `RESEND_API_KEY`, `EMAIL_FROM` | Sign-in emails. `EMAIL_FROM` must use a domain verified in Resend |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Image and video storage |
| `X_BEARER_TOKEN`, `ENCRYPTION_KEY` | Importing posts from X (the token can also be saved, encrypted, in the panel) |
| `CRON_SECRET` | Protects the scheduled-publishing endpoint |
| `TRUST_CLOUDFLARE` | Set to `1` only if Cloudflare sits in front of the site |
| `TRUST_NETLIFY` | Set to `1` when hosting on Netlify (so rate limits use the real visitor IP) |

## Deploying on Netlify

The repo is ready for Netlify: `netlify.toml` sets up the build, and `netlify/functions/cron.mts` runs scheduled
publishing every 15 minutes (the Netlify version of the Vercel cron in `vercel.json`).

1. **Import:** in Netlify, choose Add new site → Import an existing project → GitHub, then this repo. Keep the
   detected settings.
2. **Environment variables:** in Site configuration → Environment variables, add every variable from the table above
   (Import from a .env file is quickest). Also set `SITE_ENV=production` and `TRUST_NETLIFY=1`.
3. **Deploy:** every push to `main` redeploys automatically.
4. **Domain:** under Domain management, add your domain and the DNS records Netlify shows.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server (the build reads the database) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm test` | Unit, flow and security tests (no network; everything external is faked) |
| `npm run check` | All of the above, plus a build |
| `npm run admin:add` | Add an email to the admin list |
| `npm run migrate` | Import content from the old Payload CMS (safe to re-run; `-- --dry-run` only reports) |
| `npm run images:to-cloudinary` | Move stored images to Cloudinary |

## Project layout

```
src/app/(public)/   reader-facing pages
src/app/sc-control/ control panel
src/app/api/        likes, views, comments, search, contact, cron
src/components/     UI, video player, editor, popups
src/features/       domain logic (articles, comments, media, X import, settings, admins)
src/lib/            auth, security, Supabase, Cloudinary, email, sanitizing
supabase/           SQL migrations
tests/              Vitest suites
docs/               architecture, deployment, admin guide, security audit
```

## Security

- **Admin sign-in:** single-use codes, hashed and valid for 10 minutes, locked after 5 wrong tries and
  rate-limited. Sessions are server-side, last 3 days, and end immediately on sign-out.
- **Panel address:** the panel lives at `/sc-control`, and `/admin` returns a normal 404.
- **Stories:** story HTML is cleaned against an allowlist both when saved and when shown.
- **Remote media:** imports accept only X's own media servers.
- **Response headers:** strict security headers, with a Content-Security-Policy in report-only mode.

The full review is in [docs/SECURITY-AUDIT.md](docs/SECURITY-AUDIT.md). To report a vulnerability, please contact
the site owner privately rather than opening a public issue.

## Docs

- [Architecture](docs/02-ARCHITECTURE.md): how the system is built and why
- [Deployment](docs/03-DEPLOYMENT.md): environments, services, DNS and launch checklist
- [Admin guide](docs/04-ADMIN-GUIDE.md): a plain-language guide for editors
- [Security audit](docs/SECURITY-AUDIT.md)
- [Old-site audit](docs/01-AUDIT.md): the migration plan from the previous CMS

---

© Selfless Cricket. All rights reserved.

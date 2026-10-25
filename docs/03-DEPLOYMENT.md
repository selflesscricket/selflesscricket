# Deployment & operations

Recommended host: **Vercel** (first-party Next.js support: ISR, Server Actions, cron, image-free since
Cloudinary handles images). Any Node 20+ host that runs `next start` also works; replace `vercel.json`
cron with any scheduler that calls `GET /api/cron` with `Authorization: Bearer $CRON_SECRET`.

> Prices and quotas change. Verify every service's current pricing and **commercial-use terms** before
> launch. Vercel's Hobby plan is for non-commercial use, so a site with ads/brand deals needs Pro.

## Environments

| | Staging | Production |
|---|---|---|
| URL | e.g. `staging.selflesscricket.com` or the Vercel preview URL | `https://selflesscricket.com` |
| Supabase | separate project | separate project |
| `SITE_ENV` | `staging` (robots.txt blocks indexing) | `production` |
| `NEXT_PUBLIC_SITE_URL` | staging URL | `https://selflesscricket.com` |

Never point staging at the production database.

## Environment variables

See `.env.example`. All are server-only except `NEXT_PUBLIC_SITE_URL`.

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes | canonical URLs, sitemap, share links |
| `SITE_ENV` | yes | `production` enables indexing |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` | yes | database (service role bypasses RLS — server only) |
| `AUTH_SECRET` | yes | ≥32 random chars; HMAC key for OTPs, IPs, visitor ids. Rotating it invalidates outstanding codes and resets like/view dedupe |
| `RESEND_API_KEY`, `EMAIL_FROM` | yes for sign-in | admin codes + inquiry notifications |
| `CLOUDINARY_CLOUD_NAME`, `_API_KEY`, `_API_SECRET` | for uploads | media |
| `X_BEARER_TOKEN` | optional | X account import |
| `CRON_SECRET` | yes on Vercel | protects `/api/cron` |

## Service setup

### Supabase
1. Create a project (region close to readers, e.g. Mumbai `ap-south-1`).
2. SQL editor → run `supabase/migrations/20261024000000_init.sql`. Future changes go in new, dated
   migration files; never edit an applied migration.
3. Copy the project URL and **service_role** key into env. Do not use the anon key anywhere.
4. Auth is unused; you may disable email signups in Authentication settings as extra hardening.
5. Backups: enable daily backups (Pro) or Point-in-Time Recovery. Before launch and before each
   migration, take a manual dump: `supabase db dump --data-only > backup-YYYYMMDD.sql`.

### Resend
1. Add and verify `selflesscricket.com` (SPF/DKIM DNS records Resend gives you).
2. Create an API key with "sending" permission only.
3. `EMAIL_FROM="Selfless Cricket <no-reply@selflesscricket.com>"`.
4. Test: request a code at `/sc-control/login` for an allowlisted address; check spam placement.

### Cloudinary
1. Copy cloud name, API key and secret from the dashboard.
2. Uploads are signed by the server and pinned to the `selfless-cricket` folder and image formats;
   each upload is re-verified server-side (≤10 MB) before it is saved.
3. Migration uploads legacy images to `selflesscricket/legacy/*`.

### X API
1. In the X developer console, create a project/app and generate an **app-only Bearer token**.
2. As of this writing X's default is pay-per-use credits; third-party sources report about
   $0.005 per post read and a monthly read cap (figures vary between sources — confirm in the console).
3. The user-timeline endpoint returns at most ~3,200 most recent posts. For older posts use the
   archive upload in Admin → Import from X.
4. Without a token, manual articles, single-post import (via public oEmbed, text only) and archive
   import still work.

## Deploying to Vercel
1. Push the repo to GitHub; import it in Vercel (framework: Next.js).
2. Add env vars for Preview (staging values) and Production separately.
3. Deploy. The build **needs the database reachable** (static pages prerender from it).
4. Cron (`vercel.json`) runs `/api/cron` every 15 minutes. Sub-daily cron requires a paid plan; on
   Hobby, set it to daily — scheduled stories still go live on time because "live" is computed from
   `published_at`; the cron only refreshes Trending and caches.

## Launch checklist

1. Staging: run migrations → `npm run admin:add` → `npm run migrate` → verify counts printed (269/269 at audit time).
2. Smoke test on staging (desktop + phone):
   - [ ] Home, 3 categories, 3 articles, player/team/tournament pages, `/year/2026`, `/best-stories`
   - [ ] 5 old URLs from the current site open the same story (`/posts/{slug}` unchanged)
   - [ ] Unknown URL returns 404; `/sitemap.xml` lists articles; robots blocks staging
   - [ ] Admin sign-in by email code; wrong code; expired code; resend cooldown; sign out
   - [ ] Create → preview (desktop/mobile) → publish → appears on home; schedule for +5 min → appears
   - [ ] Upload image, set alt text; use as hero
   - [ ] Like/unlike; comment → appears after approval; report
   - [ ] Contact + work inquiry stored, email received
   - [ ] Change brand color → visible after save on public site; reset to default
   - [ ] X: single post import; account fetch (if token) incl. pause/resume
3. Client sign-off.
4. Production: fresh Supabase project → migration → admin → `npm run migrate` (run again right before DNS switch to pick up last posts).
5. DNS: in Vercel add `selflesscricket.com` and `www`; at the registrar set the records Vercel shows
   (apex `A` record and `www` `CNAME`). Lower TTL to 300s a day before. HTTPS is issued automatically.
6. Search Console: add the domain property, submit `/sitemap.xml`, watch Coverage for 404s.

## Rollback
- **Code:** Vercel → Deployments → "Promote" the previous deployment (instant).
- **Database:** restore from the pre-migration dump / PITR. Migrations are additive; write a new
  migration to undo a change rather than editing old ones.
- **Whole launch:** point DNS back to the old host. The old Astro site and Payload CMS are untouched by
  this project, so they remain a working fallback until decommissioned.

## Monitoring
- Vercel function logs (errors never include secrets, codes or raw IPs).
- `audit_log` table for who changed what.
- Resend dashboard for bounces; Cloudinary usage for bandwidth/credits.

## Limitations (honest list)
- Guest-like deduplication is per browser; it cannot prevent determined manipulation.
- X history via API is limited to ~3,200 recent posts and to what your X plan allows.
- Audience figures and collaborator names are copied from the old site and must be confirmed by the client.
- The privacy policy was extended for comments/likes/contact form and should be reviewed by the client.
- Ad slots are ready but no ad network approval is assumed.

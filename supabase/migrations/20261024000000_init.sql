-- Selfless Cricket — initial schema.
--
-- Access model: the Next.js server talks to Supabase with the service-role key only.
-- RLS is enabled on every table with no policies for anon/authenticated, so the public anon key
-- can neither read nor write anything. All validation and authorization happen server-side.

create extension if not exists citext;
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Admin authentication (custom email OTP; Supabase Auth is not used)
-- ---------------------------------------------------------------------------
create table admin_users (
  id uuid primary key default gen_random_uuid(),
  email citext not null unique,
  name text,
  role text not null default 'editor' check (role in ('owner', 'editor')),
  active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger admin_users_updated before update on admin_users for each row execute function set_updated_at();

create table admin_otps (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  code_hash text not null,           -- HMAC-SHA256(secret, email:code); the code itself is never stored
  expires_at timestamptz not null,
  attempts int not null default 0,
  consumed_at timestamptz,           -- set on success, or when superseded by a newer code
  created_at timestamptz not null default now()
);
create index admin_otps_email_idx on admin_otps (email, created_at desc);

create table admin_sessions (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admin_users (id) on delete cascade,
  token_hash text not null unique,   -- SHA-256 of the cookie token
  user_agent text,
  ip_hash text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index admin_sessions_admin_idx on admin_sessions (admin_id);

-- Registers one failed/attempted verification and returns the new attempt count.
create or replace function admin_otp_attempt(p_id uuid) returns int language sql as $$
  update admin_otps set attempts = attempts + 1 where id = p_id returning attempts;
$$;

-- ---------------------------------------------------------------------------
-- Rate limiting (fixed window, atomic)
-- ---------------------------------------------------------------------------
create table rate_limits (
  key text primary key,
  count int not null,
  window_start timestamptz not null
);

-- Returns true when the call is allowed, false when the limit for the window is exceeded.
create or replace function rate_limit_hit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql as $$
declare
  v_count int;
begin
  insert into rate_limits as r (key, count, window_start)
  values (p_key, 1, now())
  on conflict (key) do update set
    count = case when r.window_start < now() - make_interval(secs => p_window_seconds) then 1 else r.count + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds) then now() else r.window_start end
  returning count into v_count;
  return v_count <= p_limit;
end $$;

-- ---------------------------------------------------------------------------
-- Site settings (appearance, SEO defaults, social links, ads, about figures)
-- ---------------------------------------------------------------------------
create table site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create trigger site_settings_updated before update on site_settings for each row execute function set_updated_at();

-- ---------------------------------------------------------------------------
-- Media (Cloudinary assets; 'external' keeps legacy URLs working if Cloudinary is unavailable)
-- ---------------------------------------------------------------------------
create table media (
  id uuid primary key default gen_random_uuid(),
  provider text not null default 'cloudinary' check (provider in ('cloudinary', 'external')),
  public_id text unique,
  url text not null,
  width int,
  height int,
  format text,
  bytes int,
  alt text not null default '',
  caption text,
  legacy_id int unique,
  created_at timestamptz not null default now()
);
create index media_created_idx on media (created_at desc);

-- ---------------------------------------------------------------------------
-- Taxonomy
-- ---------------------------------------------------------------------------
create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  seo_title text,
  seo_description text,
  sort_order int not null default 0,
  active boolean not null default true,
  legacy_id int unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger categories_updated before update on categories for each row execute function set_updated_at();

create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table teams (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  short_name text,
  kind text not null default 'international' check (kind in ('international', 'franchise', 'domestic')),
  description text,
  logo_id uuid references media (id) on delete set null,
  legacy_id int unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger teams_updated before update on teams for each row execute function set_updated_at();

create table players (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  role text,
  batting_style text,
  bowling_style text,
  bio text,
  photo_id uuid references media (id) on delete set null,
  team_id uuid references teams (id) on delete set null,
  legacy_id int unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger players_updated before update on players for each row execute function set_updated_at();

create table tournaments (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  cricket_format text check (cricket_format in ('test', 'odi', 't20')),
  logo_id uuid references media (id) on delete set null,
  legacy_id int unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger tournaments_updated before update on tournaments for each row execute function set_updated_at();

create table tournament_teams (
  tournament_id uuid not null references tournaments (id) on delete cascade,
  team_id uuid not null references teams (id) on delete cascade,
  primary key (tournament_id, team_id)
);

-- ---------------------------------------------------------------------------
-- Articles
-- ---------------------------------------------------------------------------
-- An article is live when status is 'published' or 'scheduled' and published_at <= now().
-- This makes scheduling work without a cron job: a scheduled article simply becomes visible.
create table articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text,
  summary text,
  slug text not null unique,
  body_html text not null default '',
  body_json jsonb,
  body_text text not null default '',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  published_at timestamptz,
  primary_category_id uuid references categories (id) on delete set null,
  hero_media_id uuid references media (id) on delete set null,
  social_media_id uuid references media (id) on delete set null,
  story_type text not null default 'news' check (story_type in ('news', 'match_report', 'analysis', 'opinion')),
  cricket_format text check (cricket_format in ('test', 'odi', 't20')),
  seo_title text,
  seo_description text,
  canonical_url text,
  source_url text,
  source_x_post_id text unique,
  author_name text not null default 'Selfless Cricket',
  reading_minutes int not null default 1,
  word_count int not null default 0,
  comments_enabled boolean not null default true,
  view_count int not null default 0,
  like_count int not null default 0,
  comment_count int not null default 0,
  legacy_views int not null default 0,  -- view total carried over from the old CMS
  total_views int generated always as (view_count + legacy_views) stored,
  trending_score double precision not null default 0,
  legacy_id int unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(summary, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(body_text, '')), 'C')
  ) stored,
  constraint scheduled_needs_date check (status <> 'scheduled' or published_at is not null)
);
create trigger articles_updated before update on articles for each row execute function set_updated_at();
create index articles_live_idx on articles (status, published_at desc);
create index articles_category_idx on articles (primary_category_id, published_at desc);
create index articles_search_idx on articles using gin (search);
create index articles_trending_idx on articles (trending_score desc);
create index articles_views_idx on articles (total_views desc);

create table article_categories (
  article_id uuid not null references articles (id) on delete cascade,
  category_id uuid not null references categories (id) on delete cascade,
  primary key (article_id, category_id)
);
create index article_categories_cat_idx on article_categories (category_id);

create table article_tags (
  article_id uuid not null references articles (id) on delete cascade,
  tag_id uuid not null references tags (id) on delete cascade,
  primary key (article_id, tag_id)
);
create index article_tags_tag_idx on article_tags (tag_id);

create table article_players (
  article_id uuid not null references articles (id) on delete cascade,
  player_id uuid not null references players (id) on delete cascade,
  primary key (article_id, player_id)
);
create index article_players_player_idx on article_players (player_id);

create table article_teams (
  article_id uuid not null references articles (id) on delete cascade,
  team_id uuid not null references teams (id) on delete cascade,
  primary key (article_id, team_id)
);
create index article_teams_team_idx on article_teams (team_id);

create table article_tournaments (
  article_id uuid not null references articles (id) on delete cascade,
  tournament_id uuid not null references tournaments (id) on delete cascade,
  primary key (article_id, tournament_id)
);
create index article_tournaments_t_idx on article_tournaments (tournament_id);

create table article_revisions (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles (id) on delete cascade,
  title text not null,
  body_html text not null,
  admin_id uuid references admin_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index article_revisions_article_idx on article_revisions (article_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Engagement (guest likes, views, comments). Visitor ids are HMAC hashes of a random cookie.
-- ---------------------------------------------------------------------------
create table article_views (
  article_id uuid not null references articles (id) on delete cascade,
  visitor_hash text not null,
  view_date date not null default current_date,
  viewed_at timestamptz not null default now(),
  primary key (article_id, visitor_hash, view_date)  -- at most one counted view per visitor per day
);
create index article_views_recent_idx on article_views (viewed_at desc);

create table article_likes (
  article_id uuid not null references articles (id) on delete cascade,
  visitor_hash text not null,
  created_at timestamptz not null default now(),
  primary key (article_id, visitor_hash)
);
create index article_likes_recent_idx on article_likes (created_at desc);

create table comments (
  id uuid primary key default gen_random_uuid(),
  article_id uuid not null references articles (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 60),
  email text,                         -- optional, never shown publicly
  body text not null check (char_length(body) between 1 and 2000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'hidden')),
  visitor_hash text not null,
  report_count int not null default 0,
  moderated_at timestamptz,
  moderated_by uuid references admin_users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index comments_article_idx on comments (article_id, status, created_at);
create index comments_status_idx on comments (status, created_at desc);

create table comment_reports (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references comments (id) on delete cascade,
  visitor_hash text not null,
  reason text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (comment_id, visitor_hash)
);

-- Counter maintenance keeps list sorting (Most Read / Liked / Discussed) a simple indexed sort.
create or replace function bump_view_count() returns trigger language plpgsql as $$
begin
  update articles set view_count = view_count + 1 where id = new.article_id;
  return null;
end $$;
create trigger article_views_count after insert on article_views for each row execute function bump_view_count();

create or replace function sync_like_count() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update articles set like_count = like_count + 1 where id = new.article_id;
  else
    update articles set like_count = greatest(like_count - 1, 0) where id = old.article_id;
  end if;
  return null;
end $$;
create trigger article_likes_count after insert or delete on article_likes for each row execute function sync_like_count();

create or replace function sync_comment_count() returns trigger language plpgsql as $$
declare
  v_article uuid := coalesce(new.article_id, old.article_id);
begin
  update articles set comment_count = (
    select count(*) from comments where article_id = v_article and status = 'approved'
  ) where id = v_article;
  return null;
end $$;
create trigger comments_count after insert or update of status or delete on comments
  for each row execute function sync_comment_count();

create or replace function sync_report_count() returns trigger language plpgsql as $$
begin
  update comments set report_count = (
    select count(*) from comment_reports where comment_id = new.comment_id and resolved_at is null
  ) where id = new.comment_id;
  return null;
end $$;
create trigger comment_reports_count after insert or update on comment_reports
  for each row execute function sync_report_count();

-- Trending = engagement in the last 72 hours, decayed by age:
--   (views + 3·likes + 5·approved comments) / (hours since publication + 2)^1.2
create or replace function refresh_trending() returns void language sql as $$
  update articles a set trending_score = coalesce(e.score, 0)
  from (
    select a2.id,
      (coalesce(v.n, 0) + 3 * coalesce(l.n, 0) + 5 * coalesce(c.n, 0))
        / power(extract(epoch from (now() - a2.published_at)) / 3600 + 2, 1.2) as score
    from articles a2
    left join (select article_id, count(*) n from article_views where viewed_at > now() - interval '72 hours' group by 1) v on v.article_id = a2.id
    left join (select article_id, count(*) n from article_likes where created_at > now() - interval '72 hours' group by 1) l on l.article_id = a2.id
    left join (select article_id, count(*) n from comments where status = 'approved' and created_at > now() - interval '72 hours' group by 1) c on c.article_id = a2.id
    where a2.published_at is not null
  ) e
  where e.id = a.id and a.trending_score is distinct from coalesce(e.score, 0);
$$;

-- Most read within a time window, from deduplicated view events.
create or replace function most_read(p_days int, p_limit int)
returns table (article_id uuid, views bigint) language sql stable as $$
  select v.article_id, count(*) as views
  from article_views v
  join articles a on a.id = v.article_id
  where v.viewed_at > now() - make_interval(days => p_days)
    and a.status in ('published', 'scheduled') and a.published_at <= now()
  group by v.article_id
  order by views desc
  limit p_limit;
$$;

-- Live articles published on this calendar day in earlier years.
create or replace function on_this_day(p_month int, p_day int, p_limit int)
returns setof articles language sql stable as $$
  select * from articles
  where status in ('published', 'scheduled') and published_at <= now()
    and extract(month from published_at at time zone 'Asia/Kolkata') = p_month
    and extract(day from published_at at time zone 'Asia/Kolkata') = p_day
    and extract(year from published_at at time zone 'Asia/Kolkata') < extract(year from now() at time zone 'Asia/Kolkata')
  order by published_at desc
  limit p_limit;
$$;

-- Distinct years that have live articles, for /year.
create or replace function archive_years()
returns table (year int, articles bigint) language sql stable as $$
  select extract(year from published_at at time zone 'Asia/Kolkata')::int as year, count(*)
  from articles
  where status in ('published', 'scheduled') and published_at <= now()
  group by 1 order by 1 desc;
$$;

-- ---------------------------------------------------------------------------
-- Homepage layout
-- ---------------------------------------------------------------------------
create table homepage_sections (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in (
    'featured', 'trending', 'most_read', 'latest', 'category', 'best_stories',
    'editor_picks', 'topics', 'about', 'collaborators', 'on_this_day', 'ad'
  )),
  title text not null,
  category_id uuid references categories (id) on delete cascade,
  item_limit int not null default 6 check (item_limit between 1 and 24),
  sort_order int not null default 0,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger homepage_sections_updated before update on homepage_sections for each row execute function set_updated_at();

create table homepage_picks (
  section_id uuid not null references homepage_sections (id) on delete cascade,
  article_id uuid not null references articles (id) on delete cascade,
  sort_order int not null default 0,
  primary key (section_id, article_id)
);

-- ---------------------------------------------------------------------------
-- Inquiries, redirects, X import, audit log
-- ---------------------------------------------------------------------------
create table inquiries (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('contact', 'work')),
  name text not null,
  email text not null,
  company text,
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  ip_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger inquiries_updated before update on inquiries for each row execute function set_updated_at();
create index inquiries_status_idx on inquiries (status, created_at desc);

create table redirects (
  id uuid primary key default gen_random_uuid(),
  from_path text not null unique check (from_path like '/%'),
  to_path text not null,
  status_code int not null default 301 check (status_code in (301, 302, 307, 308)),
  hits int not null default 0,
  created_at timestamptz not null default now()
);

create table x_import_jobs (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('account', 'archive')),
  handle text not null,
  x_user_id text,
  status text not null default 'pending' check (status in ('pending', 'running', 'completed', 'failed', 'limited')),
  next_token text,               -- X pagination cursor; lets an interrupted fetch resume
  pages_fetched int not null default 0,
  fetched_count int not null default 0,
  more_available boolean not null default true,
  last_error text,
  created_by uuid references admin_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger x_import_jobs_updated before update on x_import_jobs for each row execute function set_updated_at();

create table x_posts (
  id text primary key,           -- the X post id, so the same post can never be stored twice
  job_id uuid references x_import_jobs (id) on delete set null,
  author_handle text not null,
  text text not null,
  posted_at timestamptz,
  url text not null,
  media jsonb not null default '[]'::jsonb,
  import_status text not null default 'available' check (import_status in ('available', 'imported', 'skipped', 'failed')),
  article_id uuid references articles (id) on delete set null,
  error text,
  fetched_at timestamptz not null default now(),
  search tsvector generated always as (to_tsvector('english', coalesce(text, ''))) stored
);
create index x_posts_job_idx on x_posts (job_id, posted_at desc);
create index x_posts_handle_idx on x_posts (author_handle, posted_at desc);
create index x_posts_search_idx on x_posts using gin (search);

create table audit_log (
  id bigint generated always as identity primary key,
  admin_id uuid references admin_users (id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_recent_idx on audit_log (created_at desc);

-- ---------------------------------------------------------------------------
-- Row Level Security: enabled everywhere, no policies => anon/authenticated get nothing.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

revoke execute on all functions in schema public from anon, authenticated, public;
grant execute on all functions in schema public to service_role;

-- ---------------------------------------------------------------------------
-- Defaults
-- ---------------------------------------------------------------------------
insert into site_settings (key, value) values
  ('appearance', '{"primary": "#0984e3"}'),
  ('seo', '{"siteTitle": "Selfless Cricket", "titleSuffix": "Selfless Cricket", "description": "Cricket news, stats, and stories from Selfless Cricket.", "twitterHandle": "@selflesscricket"}'),
  ('social', '{"x": "https://x.com/selflesscricket", "instagram": "https://www.instagram.com/selflesscricket", "threads": "https://www.threads.com/@selflesscricket", "youtube": "https://www.youtube.com/@selflesscricket", "facebook": "https://www.facebook.com/selflesscricket", "email": "contact@selflesscricket.com"}'),
  ('ads', '{"enabled": false, "client": "", "slots": {"home": "", "listing": "", "article": "", "sidebar": ""}}'),
  ('about', '{"platforms": [{"label": "X (Twitter)", "value": "30K+"}, {"label": "Instagram", "value": "250K+"}, {"label": "Threads", "value": "250K+"}], "stats": [{"label": "Impressions", "value": "1.5B+"}, {"label": "Likes", "value": "20M+"}, {"label": "Site visits", "value": "10M+"}, {"label": "Engagement", "value": "100M+"}, {"label": "Countries", "value": "15+"}], "collaborators": ["Swiggy", "Probo", "Polymarket", "SportsClaus", "Netflix", "OddsPlay"]}'),
  ('comments', '{"autoApprove": true}'),
  ('xImport', '{"storePosts": true}'),
  ('notifications', '{"inquiryEmail": "contact@selflesscricket.com", "notifyOnComment": false}');

insert into homepage_sections (kind, title, item_limit, sort_order) values
  ('featured', 'Featured', 1, 10),
  ('trending', 'Trending Now', 5, 20),
  ('latest', 'Latest News', 8, 30),
  ('most_read', 'Most read this week', 5, 40),
  ('topics', 'Trending Topics', 8, 50),
  ('best_stories', 'Best Stories', 4, 90),
  ('on_this_day', 'On This Day', 3, 95),
  ('about', 'About Selfless Cricket', 1, 1),
  ('collaborators', 'Proudly Collaborated With', 1, 2);

-- New navigation (Cricket / Politics / Browse menus). Run in the Supabase SQL editor.
-- Safe and re-runnable. NO article is deleted or edited except for its category; no category is deleted.
--
-- Old category                     -> New category (menu label)
-- CRICKET
--   ipl                            -> ipl                     (IPL)                        kept
--   international-cricket          -> international-cricket   (International)              kept, renamed
--   records-stats                  -> records-stats           (Records & Stats)            kept
--   opinion-fan-reactions          -> opinion-fan-reactions   (Opinions and Reactions)     kept, renamed
--   transfers-rumours   (2 posts)  -> cricket-other-news      (Other News)                 moved, old one hidden
--   player-news        (22 posts)  -> cricket-other-news      (Other News)                 moved, old one hidden
-- POLITICS
--   parliament-government (1 post) -> indian-politics         (Indian Politics)            moved, old one hidden
--   state-politics        (1 post) -> indian-politics         (Indian Politics)            moved, old one hidden
--   political-leaders-parties (0)  -> indian-politics         (Indian Politics)            old one hidden
--   policies-public-affairs   (0)  -> politics-other-news     (Other News)                 old one hidden
--   world-politics                 -> world-politics          (World Politics)             kept
--   elections-campaigns            -> elections-campaigns     (Elections)                  kept, renamed
--   political-analysis-opinion     -> political-analysis-opinion (Opinion and Analysis)    kept, renamed
--
-- Old category URLs redirect to the new ones. Story URLs (/posts/...) never change.

-- 1. New categories
insert into categories (name, slug, sort_order, article_type, description) values
  ('Other News', 'cricket-other-news', 50, 'cricket', 'More cricket news and stories.'),
  ('Indian Politics', 'indian-politics', 200, 'politics', 'Parliament, government, states, leaders and parties in India.'),
  ('Other News', 'politics-other-news', 240, 'politics', 'More political news and stories.')
on conflict (slug) do nothing;

-- 2. Names and order of the kept categories
update categories set name = 'IPL', sort_order = 10 where slug = 'ipl';
update categories set name = 'International', sort_order = 20 where slug = 'international-cricket';
update categories set name = 'Records & Stats', sort_order = 30 where slug = 'records-stats';
update categories set name = 'Opinions and Reactions', sort_order = 40 where slug = 'opinion-fan-reactions';
update categories set name = 'World Politics', sort_order = 210 where slug = 'world-politics';
update categories set name = 'Elections', sort_order = 220 where slug = 'elections-campaigns';
update categories set name = 'Opinion and Analysis', sort_order = 230 where slug = 'political-analysis-opinion';

-- 3. Move articles from retired categories to their new category (main category and category links)
drop table if exists category_moves;
create temporary table category_moves (old_slug text, new_slug text);
insert into category_moves values
  ('transfers-rumours', 'cricket-other-news'),
  ('player-news', 'cricket-other-news'),
  ('parliament-government', 'indian-politics'),
  ('state-politics', 'indian-politics'),
  ('political-leaders-parties', 'indian-politics'),
  ('policies-public-affairs', 'politics-other-news');

update articles a
set primary_category_id = n.id
from category_moves m
join categories o on o.slug = m.old_slug
join categories n on n.slug = m.new_slug
where a.primary_category_id = o.id;

insert into article_categories (article_id, category_id)
select ac.article_id, n.id
from article_categories ac
join categories o on o.id = ac.category_id
join category_moves m on m.old_slug = o.slug
join categories n on n.slug = m.new_slug
on conflict do nothing;

delete from article_categories ac
using categories o, category_moves m
where ac.category_id = o.id and o.slug = m.old_slug;

-- 4. Retired categories are hidden (kept, not deleted), and their URLs redirect
update categories set active = false
where slug in (select old_slug from category_moves);

insert into redirects (from_path, to_path, status_code)
select '/category/' || old_slug, '/category/' || new_slug, 301 from category_moves
on conflict (from_path) do update set to_path = excluded.to_path, status_code = 301;

-- 5. Homepage: the Transfers section now shows Other News; the Player News section is hidden
update homepage_sections set category_id = (select id from categories where slug = 'cricket-other-news'), title = 'Other News'
where kind = 'category' and category_id = (select id from categories where slug = 'transfers-rumours');
update homepage_sections set visible = false
where kind = 'category' and category_id = (select id from categories where slug = 'player-news');
update homepage_sections set title = 'International' where kind = 'category' and category_id = (select id from categories where slug = 'international-cricket');
update homepage_sections set title = 'Opinions and Reactions' where kind = 'category' and category_id = (select id from categories where slug = 'opinion-fan-reactions');

-- 6. Browse > Politicians / Parties / Region are groups of tags
alter table tags add column if not exists tag_group text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tags_tag_group_check') then
    alter table tags add constraint tags_tag_group_check check (tag_group in ('politician', 'party', 'region'));
  end if;
end $$;
create index if not exists tags_group_idx on tags (tag_group) where tag_group is not null;

-- Check afterwards (both should return 0):
--   select count(*) from articles where primary_category_id is null;
--   select count(*) from articles a join categories c on c.id = a.primary_category_id where not c.active;

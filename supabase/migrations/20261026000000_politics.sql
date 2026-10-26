-- Politics section: one "article_type" on categories and articles (cricket | politics).
-- Additive and safe to re-run. Every existing category and article stays Cricket.

alter table categories add column if not exists article_type text not null default 'cricket';
alter table articles add column if not exists article_type text not null default 'cricket';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'categories_article_type_check') then
    alter table categories add constraint categories_article_type_check check (article_type in ('cricket', 'politics'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'articles_article_type_check') then
    alter table articles add constraint articles_article_type_check check (article_type in ('cricket', 'politics'));
  end if;
end $$;

create index if not exists articles_type_published_idx on articles (article_type, published_at desc);

-- An article's category must belong to the same type (a Politics story can't sit in a Cricket category).
create or replace function check_article_category_type() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare cat_type text;
begin
  if new.primary_category_id is not null then
    select article_type into cat_type from categories where id = new.primary_category_id;
    if cat_type is not null and cat_type <> new.article_type then
      raise exception 'Category type (%) does not match article type (%).', cat_type, new.article_type;
    end if;
  end if;
  return new;
end $$;

revoke execute on function check_article_category_type() from anon, authenticated, public;

drop trigger if exists articles_category_type on articles;
create trigger articles_category_type
before insert or update of primary_category_id, article_type on articles
for each row execute function check_article_category_type();

-- The seven Politics categories (skipped if a category with the same slug already exists).
insert into categories (name, slug, sort_order, article_type) values
  ('Parliament & Government', 'parliament-government', 200, 'politics'),
  ('Elections & Campaigns', 'elections-campaigns', 210, 'politics'),
  ('Political Leaders & Parties', 'political-leaders-parties', 220, 'politics'),
  ('Policies & Public Affairs', 'policies-public-affairs', 230, 'politics'),
  ('State Politics', 'state-politics', 240, 'politics'),
  ('World Politics', 'world-politics', 250, 'politics'),
  ('Political Analysis & Opinion', 'political-analysis-opinion', 260, 'politics')
on conflict (slug) do nothing;

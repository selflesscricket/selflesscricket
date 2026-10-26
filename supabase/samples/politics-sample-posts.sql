-- Two sample Politics posts for testing. Run AFTER supabase/migrations/20261026000000_politics.sql.
-- Safe to re-run (skipped if they already exist). To remove them later, run the DELETE at the bottom.

with posts (title, slug, summary, body, category_slug) as (
  values
    (
      'Sample: Parliament Opens Winter Session With Key Bills on the Agenda',
      'sample-parliament-winter-session',
      'A test story for the new Politics section: the winter session begins with several bills listed for debate.',
      '<p>This is a <strong>sample Politics story</strong> created to test the new Politics section. It can be edited or deleted from the control panel.</p><h2>What is on the agenda</h2><p>Lawmakers are expected to take up several bills during the session, alongside debates on the economy and public services.</p><ul><li>Bills listed for introduction and passage</li><li>Question hour and committee reports</li><li>Debates on current issues</li></ul><p>Watch this space for updates as the session progresses.</p>',
      'parliament-government'
    ),
    (
      'Sample: What to Watch as States Head Into a Busy Election Season',
      'sample-state-election-season',
      'A test story for the new Politics section: a quick guide to the issues and dates that will shape the coming state elections.',
      '<p>This is a <strong>sample Politics story</strong> created to test the new Politics section. It can be edited or deleted from the control panel.</p><h2>The big issues</h2><p>Jobs, prices and local development are expected to dominate campaigns across the states going to the polls.</p><h2>Key dates</h2><p>Schedules are announced by the Election Commission; nomination, polling and counting dates will be added here once confirmed.</p>',
      'elections-campaigns'
    )
),
inserted as (
  insert into articles (title, slug, summary, body_html, body_text, status, published_at, primary_category_id, article_type, story_type, word_count, reading_minutes)
  select p.title, p.slug, p.summary, p.body,
         regexp_replace(p.body, '<[^>]+>', ' ', 'g'),
         'published', now(), c.id, 'politics', 'news', 80, 1
  from posts p join categories c on c.slug = p.category_slug
  on conflict (slug) do nothing
  returning id, primary_category_id
)
insert into article_categories (article_id, category_id)
select id, primary_category_id from inserted;

-- Remove the samples:
-- delete from articles where slug in ('sample-parliament-winter-session', 'sample-state-election-season');

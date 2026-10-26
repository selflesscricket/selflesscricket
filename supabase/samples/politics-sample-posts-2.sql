-- One sample post for each Politics category that doesn't have one yet.
-- Run AFTER supabase/migrations/20261027000000_new_navigation.sql. Safe to re-run.
-- (Indian Politics and Elections already have the earlier samples.)
with posts (title, slug, summary, body, category_slug) as (
  values
    (
      'Sample: World Leaders Meet for a Summit on Climate and Trade',
      'sample-world-leaders-summit',
      'A test story for World Politics: leaders gather to discuss climate targets and trade rules.',
      '<p>This is a <strong>sample World Politics story</strong> created for testing. It can be edited or deleted from the control panel.</p><h2>On the table</h2><p>Climate goals, trade rules and regional security are expected to lead the talks.</p>',
      'world-politics'
    ),
    (
      'Sample: Why Coalition Politics Is Here to Stay',
      'sample-coalition-politics-analysis',
      'A test story for Opinion and Analysis: a look at how alliances shape modern governments.',
      '<p>This is a <strong>sample Opinion and Analysis story</strong> created for testing. It can be edited or deleted from the control panel.</p><h2>The argument</h2><p>Alliances bring different voices to the table, and that changes how decisions get made.</p>',
      'political-analysis-opinion'
    ),
    (
      'Sample: Five Political Stories to Watch This Week',
      'sample-politics-week-ahead',
      'A test story for Politics Other News: a quick roundup of what is coming up.',
      '<p>This is a <strong>sample Other News story</strong> created for testing. It can be edited or deleted from the control panel.</p><ul><li>Key meetings and sessions</li><li>Policy announcements</li><li>Results and reactions</li></ul>',
      'politics-other-news'
    )
),
inserted as (
  insert into articles (title, slug, summary, body_html, body_text, status, published_at, primary_category_id, article_type, story_type, word_count, reading_minutes)
  select p.title, p.slug, p.summary, p.body, regexp_replace(p.body, '<[^>]+>', ' ', 'g'),
         'published', now(), c.id, 'politics', 'news', 60, 1
  from posts p join categories c on c.slug = p.category_slug
  on conflict (slug) do nothing
  returning id, primary_category_id
)
insert into article_categories (article_id, category_id)
select id, primary_category_id from inserted;

-- Remove these samples later:
-- delete from articles where slug in ('sample-world-leaders-summit', 'sample-coalition-politics-analysis', 'sample-politics-week-ahead');

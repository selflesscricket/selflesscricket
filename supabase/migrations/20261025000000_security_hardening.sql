-- Security hardening (prepared during the local audit; NOT applied to any database).
-- Apply manually in the Supabase SQL editor after review. Safe to re-run; changes no data.
--
-- 1. Objects created later inherit no access for the public API roles. The init migration revoked access on
--    existing tables/functions, but Supabase grants anon/authenticated access to new objects by default.
-- 2. Every function gets a fixed search_path, so a function can never resolve a table or function from
--    an unexpected schema.

alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated, public;

do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prokind = 'f'
      -- Only our own functions: skip ones installed by extensions (e.g. citext), which belong to Supabase.
      and pg_get_userbyid(p.proowner) = current_user
      and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('alter function %s set search_path = public, pg_temp', f.sig);
  end loop;
end $$;

-- Re-assert the init migration's lockdown for anything added since.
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

-- Verification queries (run after applying; each should return no rows):
--   select tablename from pg_tables where schemaname = 'public' and not rowsecurity;
--   select grantee, table_name, privilege_type from information_schema.role_table_grants
--     where table_schema = 'public' and grantee in ('anon', 'authenticated');
--   select routine_name from information_schema.role_routine_grants
--     where routine_schema = 'public' and grantee in ('anon', 'authenticated');

-- Hand-over: admin@selflesscricket.com becomes the super owner (can never be deactivated, demoted, renamed away or
-- deleted). shashankspandey04@gmail.com stays an owner, without that protection. Matches src/lib/auth/super-owner.ts.

insert into admin_users (email, role, active)
values ('admin@selflesscricket.com', 'owner', true)
on conflict (email) do update set role = 'owner', active = true;

create or replace function protect_super_owner() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if lower(old.email::text) = 'admin@selflesscricket.com' then
      raise exception 'The super owner cannot be removed.';
    end if;
    return old;
  end if;
  if lower(old.email::text) = 'admin@selflesscricket.com'
     and (not new.active or new.role <> 'owner' or lower(new.email::text) <> 'admin@selflesscricket.com') then
    raise exception 'The super owner''s access cannot be changed.';
  end if;
  return new;
end $$;

revoke execute on function protect_super_owner() from anon, authenticated, public;

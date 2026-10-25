-- The super owner (shashankspandey04@gmail.com) can never be deactivated, demoted, renamed away or deleted.
-- The panel enforces the same rule (src/lib/auth/super-owner.ts); this makes it hold for any other path too.

insert into admin_users (email, role, active)
values ('shashankspandey04@gmail.com', 'owner', true)
on conflict (email) do update set role = 'owner', active = true;

create or replace function protect_super_owner() returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'DELETE' then
    if lower(old.email::text) = 'shashankspandey04@gmail.com' then
      raise exception 'The super owner cannot be removed.';
    end if;
    return old;
  end if;
  if lower(old.email::text) = 'shashankspandey04@gmail.com'
     and (not new.active or new.role <> 'owner' or lower(new.email::text) <> 'shashankspandey04@gmail.com') then
    raise exception 'The super owner''s access cannot be changed.';
  end if;
  return new;
end $$;

revoke execute on function protect_super_owner() from anon, authenticated, public;

drop trigger if exists admin_users_protect_super_owner on admin_users;
create trigger admin_users_protect_super_owner
before update or delete on admin_users
for each row execute function protect_super_owner();

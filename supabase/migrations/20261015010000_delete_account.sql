-- Lets a signed-in user delete their own account and all of their data.
--
-- Apple requires in-app account deletion for apps that offer sign-in. Every
-- user-owned table references auth.users with "on delete cascade", so removing
-- the auth user removes profiles, routines, sessions, sets, meals, water,
-- weight, supplements and custom exercises/foods in one statement.
--
-- Runs as the function owner (security definer) because clients cannot write
-- to the auth schema; it only ever deletes the caller's own row.
--
-- NOTE: when progress photos are added (Supabase Storage), objects in the
-- bucket are NOT removed by this cascade and must be deleted here too.
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated';
  end if;

  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

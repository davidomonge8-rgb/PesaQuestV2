begin;

create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text,
  created_at timestamptz not null
);

alter table public.user_profiles enable row level security;
revoke all on public.user_profiles from public, anon, authenticated;
grant select on public.user_profiles to authenticated;

drop policy if exists read_own_profile on public.user_profiles;
create policy read_own_profile on public.user_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.sync_pesaquest_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.user_profiles (user_id, email, created_at)
  values (new.id, new.email, new.created_at)
  on conflict (user_id) do update set email = excluded.email;
  return new;
end;
$$;

revoke all on function public.sync_pesaquest_user_profile() from public, anon, authenticated;

drop trigger if exists sync_pesaquest_user_profile on auth.users;
create trigger sync_pesaquest_user_profile
  after insert or update of email on auth.users
  for each row execute function public.sync_pesaquest_user_profile();

insert into public.user_profiles (user_id, email, created_at)
select id, email, created_at from auth.users
on conflict (user_id) do update set email = excluded.email;

commit;

begin;

create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  last_four text check (last_four ~ '^[0-9]{4}$'),
  opening_balance numeric(14,2) not null default 0,
  unique (user_id, id),
  unique (user_id, name)
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  label text not null check (length(trim(label)) between 1 and 80),
  bucket text not null check (bucket in ('Needs', 'Wants', 'Savings')),
  note text not null default '',
  default_limit numeric(14,2) not null default 0 check (default_limit >= 0),
  created_at timestamptz not null default now(),
  unique (user_id, id),
  unique (user_id, name)
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  account_id uuid not null,
  category_id uuid,
  merchant text not null check (length(trim(merchant)) between 1 and 120),
  entry_date date not null,
  amount numeric(14,2) not null check (amount <> 0),
  created_at timestamptz not null default now(),
  check (amount > 0 or category_id is not null),
  foreign key (user_id, account_id) references public.accounts(user_id, id),
  foreign key (user_id, category_id) references public.categories(user_id, id)
);

create index if not exists transactions_user_date_idx on public.transactions(user_id, entry_date desc);

create table if not exists public.budget_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  category_id uuid not null,
  month date not null check (extract(day from month) = 1),
  amount numeric(14,2) not null check (amount >= 0),
  unique (user_id, category_id, month),
  foreign key (user_id, category_id) references public.categories(user_id, id) on delete cascade
);

do $$
declare
  relation text;
begin
  foreach relation in array array['accounts', 'categories', 'transactions', 'budget_limits'] loop
    execute format('alter table public.%I enable row level security', relation);
    execute format('revoke all on public.%I from public, anon, authenticated', relation);
    execute format('grant select, insert, update on public.%I to authenticated', relation);
    execute format('drop policy if exists own_rows on public.%I', relation);
    execute format(
      'create policy own_rows on public.%I to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      relation
    );
  end loop;
end $$;

create or replace function public.initialize_pesaquest()
returns void
language sql
security invoker
set search_path = ''
as $$
  insert into public.accounts (name)
  values ('Checking'), ('High-Yield Savings')
  on conflict (user_id, name) do nothing;

  insert into public.categories (name, label, bucket, note)
  values
    ('Housing & Rent', 'Housing', 'Needs', 'Fixed monthly'),
    ('Groceries', 'Groceries', 'Needs', 'Weekly essentials'),
    ('Utilities & Internet', 'Utilities', 'Needs', 'Power, water & internet'),
    ('Transport', 'Transport', 'Needs', 'Transit & fuel'),
    ('Dining & Coffee', 'Dining', 'Wants', 'Restaurants & cafés'),
    ('Shopping & Personal', 'Shopping', 'Wants', 'Clothing, books, gifts'),
    ('Emergency Fund', 'Savings', 'Savings', 'High-yield savings'),
    ('Index Investing', 'Investing', 'Savings', 'Monthly contribution')
  on conflict (user_id, name) do nothing;
$$;

revoke all on function public.initialize_pesaquest() from public, anon;
grant execute on function public.initialize_pesaquest() to authenticated;

create table if not exists public.budget_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  needs smallint not null check (needs between 0 and 100),
  wants smallint not null check (wants between 0 and 100),
  savings smallint not null check (savings between 0 and 100),
  check (needs + wants + savings = 100),
  unique (user_id, month)
);

alter table public.budget_plans enable row level security;
revoke all on public.budget_plans from public, anon, authenticated;
grant select, insert, update on public.budget_plans to authenticated;

drop policy if exists own_rows on public.budget_plans;
create policy own_rows on public.budget_plans to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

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

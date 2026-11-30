begin;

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

commit;

-- Run this once in your Supabase project: Dashboard → SQL Editor → New query → paste → Run.
-- It creates the table that holds saved splits. Row Level Security makes sure
-- each signed-in user can only see, add and delete their own splits.

create table if not exists public.splits (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at     timestamptz not null default now(),
  title          text,
  mode           text not null check (mode in ('even', 'items')),
  subtotal_cents integer not null check (subtotal_cents >= 0),
  tax_cents      integer not null check (tax_cents >= 0),
  tip_percent    numeric not null default 0 check (tip_percent >= 0),
  tip_cents      integer not null check (tip_cents >= 0),
  total_cents    integer not null check (total_cents >= 0),
  -- [{ name, food, tax, tip, total }] with amounts in cents
  people         jsonb not null,
  -- [{ name, price, sharedBy: [names] }] for "by item" splits, otherwise null
  items          jsonb
);

create index if not exists splits_user_created_idx on public.splits (user_id, created_at desc);

alter table public.splits enable row level security;

-- Signed-in users may read, add and delete rows (RLS below limits them to their own).
-- Signed-out visitors (the anon role) get no access at all.
grant select, insert, delete on public.splits to authenticated;
revoke all on public.splits from anon;

drop policy if exists "Users read their own splits" on public.splits;
create policy "Users read their own splits" on public.splits
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Users add their own splits" on public.splits;
create policy "Users add their own splits" on public.splits
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Users delete their own splits" on public.splits;
create policy "Users delete their own splits" on public.splits
  for delete to authenticated using ((select auth.uid()) = user_id);

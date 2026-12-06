-- F GRADE web: tables + RLS policies

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null default '',
  team text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.power (
  user_id uuid primary key references auth.users(id) on delete cascade,
  team_name text not null default '',
  nickname text not null default '',
  personal integer not null default 0,
  team integer not null default 0,
  roster integer not null default 0,
  updated_at timestamptz not null default now()
);

create index if not exists idx_power_personal on public.power (personal desc);
create index if not exists idx_power_team on public.power (team desc);

alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.power enable row level security;

create policy "profiles readable by all" on public.profiles
  for select using (true);

create policy "profiles insert own" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles update own" on public.profiles
  for update using (auth.uid() = id);

create policy "saves read own" on public.saves
  for select using (auth.uid() = user_id);

create policy "saves insert own" on public.saves
  for insert with check (auth.uid() = user_id);

create policy "saves update own" on public.saves
  for update using (auth.uid() = user_id);

create policy "power readable by all" on public.power
  for select using (true);

create policy "power insert own" on public.power
  for insert with check (auth.uid() = user_id);

create policy "power update own" on public.power
  for update using (auth.uid() = user_id);
-- 9) 授权：让 anon / authenticated 角色能访问这些表（RLS 仍负责行级隔离）
grant usage on schema public to postgres, anon, authenticated, service_role;
grant all privileges on all tables in schema public to postgres, anon, authenticated, service_role;
grant all privileges on all sequences in schema public to postgres, anon, authenticated, service_role;

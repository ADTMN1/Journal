-- THE PROCESS — initial schema.
--
-- Owned by the backend. Apply it with:  npm run migrate
-- (or paste it into the Supabase SQL editor).
--
-- The API server talks to Postgres through the Supabase service-role client, so
-- it bypasses RLS and scopes every query by the verified JWT subject. The RLS
-- policies below keep any *direct* client access (anon/authenticated roles)
-- owner-isolated as defense in depth, and rows are keyed by auth.uid().

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------------ profiles

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  currency text not null default 'USD',
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles are owner-only"
  on public.profiles for all
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- -------------------------------------------------------------------- trades

create table if not exists public.trades (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users (id) on delete cascade,
  symbol text not null check (length(symbol) between 1 and 24),
  side text not null check (side in ('Buy', 'Sell')),
  asset_class text not null check (asset_class in ('forex','metal','crypto','stock','other')),
  entry_price numeric(20, 8) not null check (entry_price > 0),
  exit_price numeric(20, 8) check (exit_price > 0),
  quantity numeric(20, 8) not null check (quantity > 0),
  contract_size numeric(20, 8) check (contract_size > 0),
  fees numeric(20, 8) not null default 0 check (fees >= 0),
  closed_fraction numeric(5, 4) not null default 1 check (closed_fraction between 0 and 1),
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  pnl numeric(20, 8) not null default 0,
  result text not null default 'Breakeven' check (result in ('Win','Loss','Breakeven')),
  setup text,
  market_condition text check (market_condition in ('Trending','Ranging','Volatile','Other')),
  session text check (session in ('Asian','London','New York','Other')),
  mood text check (mood in ('Calm','Confident','Anxious','Frustrated')),
  notes text,
  strategy text,
  created_at timestamptz not null default now(),
  check (exit_price is not null or closed_at is null)
);

alter table public.trades enable row level security;

create policy "trades are owner-only"
  on public.trades for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists trades_owner_opened_idx
  on public.trades (user_id, opened_at desc);

-- --------------------------------------------------------- journal_entries

create table if not exists public.journal_entries (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users (id) on delete cascade,
  trade_id uuid references public.trades (id) on delete set null,
  entry_date date not null default current_date,
  symbol text not null,
  setup text not null default '',
  market_condition text not null default 'Other',
  mood text not null default 'Calm',
  result text not null default 'Breakeven' check (result in ('Win','Loss','Breakeven')),
  pnl numeric(20, 8) not null default 0,
  lessons text not null default '',
  created_at timestamptz not null default now()
);

alter table public.journal_entries enable row level security;

create policy "journal entries are owner-only"
  on public.journal_entries for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists journal_owner_date_idx
  on public.journal_entries (user_id, entry_date desc);

-- -------------------------------------------------------------------- goals

create table if not exists public.goals (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null,
  target numeric(20, 8),
  current numeric(20, 8),
  status text not null default 'in-progress' check (status in ('in-progress','completed','at-risk')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.goals enable row level security;

create policy "goals are owner-only"
  on public.goals for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create index if not exists goals_owner_idx
  on public.goals (user_id, created_at);

-- A trigger keeps the resolved display name on profiles in sync with auth.
create or replace function public.handle_new_user() returns trigger
  language plpgsql
  security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data ->> 'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
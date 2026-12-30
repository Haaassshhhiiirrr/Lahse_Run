-- Applied to Supabase project lvitqhjgaeyougqxlsup on 2026-12-30.
-- Restrict public execution of the managed RLS event-trigger function.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
grant execute on function public.rls_auto_enable() to postgres, service_role;

-- LAHSE RUN — Supabase account and cloud-save foundation.
-- This schema is safe to apply to an empty project. For existing projects, use
-- timestamped migrations in supabase/migrations instead of rerunning this file.

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Runner',
  linked_guest_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version >= 1),
  revision bigint not null default 1 check (revision >= 1),
  device_id text not null,
  save_payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
create table if not exists public.player_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 0 check (coins >= 0),
  rhythm_notes bigint not null default 0 check (rhythm_notes >= 0),
  hoverboard_uses integer not null default 0 check (hoverboard_uses >= 0),
  mystery_boxes integer not null default 0 check (mystery_boxes >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists public.player_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('character','hoverboard','world','outfit','cosmetic','bundle')),
  item_id text not null,
  source_order_id text not null,
  granted_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);
create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('stripe','razorpay','apple_iap','google_play')),
  provider_order_id text not null unique,
  product_id text not null,
  status text not null check (status in ('pending','verified','failed','refunded')),
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);
create table if not exists public.processed_webhooks (
  event_id text primary key,
  provider text not null,
  processed_at timestamptz not null default now()
);
create table if not exists public.migration_audits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  guest_device_id text not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.player_wallets enable row level security;
alter table public.player_entitlements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.processed_webhooks enable row level security;
alter table public.migration_audits enable row level security;

create policy profiles_select_own on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy profiles_insert_own on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy player_saves_select_own on public.player_saves for select to authenticated using ((select auth.uid()) = user_id);
create policy player_saves_insert_own on public.player_saves for insert to authenticated with check ((select auth.uid()) = user_id);
create policy player_saves_update_own on public.player_saves for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy player_wallets_select_own on public.player_wallets for select to authenticated using ((select auth.uid()) = user_id);
create policy player_entitlements_select_own on public.player_entitlements for select to authenticated using ((select auth.uid()) = user_id);
create policy purchase_orders_select_own on public.purchase_orders for select to authenticated using ((select auth.uid()) = user_id);
create policy migration_audits_select_own on public.migration_audits for select to authenticated using ((select auth.uid()) = user_id);
create policy processed_webhooks_deny_client on public.processed_webhooks for all to anon, authenticated using (false) with check (false);

create index if not exists purchase_orders_user_id_idx on public.purchase_orders(user_id);
create index if not exists migration_audits_user_id_idx on public.migration_audits(user_id);

revoke all on public.player_wallets, public.player_entitlements, public.purchase_orders, public.processed_webhooks, public.migration_audits from anon, authenticated;
grant select on public.player_wallets, public.player_entitlements, public.purchase_orders, public.migration_audits to authenticated;
grant select, insert, update on public.profiles, public.player_saves to authenticated;

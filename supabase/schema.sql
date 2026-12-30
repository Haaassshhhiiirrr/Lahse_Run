-- =============================================================================
-- LAHSE RUN — Universal Player Account, Cloud Save & Verified Entitlement Schema
-- Target: Supabase PostgreSQL (Auth + RLS)
--
-- IMPORTANT SETUP REQUIREMENTS (do NOT commit secrets):
-- 1. Create a Supabase project and run this schema in the SQL Editor.
-- 2. Configure Auth providers in Supabase Dashboard -> Authentication -> Providers:
--    - Google (Client ID + Secret, redirect: <APP_URL>/auth/callback)
--    - Apple (Service ID + Secret Key, redirect: <APP_URL>/auth/callback)
--    - Email (Magic link / OTP or email+password with confirmation enabled)
--    - X / Twitter (OAuth 2.0 Client ID + Secret, redirect: <APP_URL>/auth/callback)
-- 3. Add public browser vars to .env (safe to expose):
--    - VITE_SUPABASE_URL=https://<project-ref>.supabase.co
--    - VITE_SUPABASE_ANON_KEY=<public-anon-key>
--    - VITE_AUTH_PROVIDERS=google,apple,email,x
-- 4. Add private server-only secrets to Edge Functions / server env (NEVER VITE_*):
--    - SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
--    - PAYMENT_WEBHOOK_SECRET=<provider-webhook-secret>
-- 5. Install `@supabase/supabase-js` and wire live calls inside `src/game/cloudSave.ts`.
-- =============================================================================

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Runner',
  primary_provider text not null check (primary_provider in ('google', 'apple', 'email', 'x')),
  linked_guest_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.player_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null default 1 check (schema_version >= 1),
  revision bigint not null default 0 check (revision >= 0),
  device_id text not null,
  -- Stores non-financial game progress & preferences (coins/entitlements remain authoritative on server).
  save_payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Server-write-only wallet balances (prevents client JSON tampering).
create table if not exists public.player_wallets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 0 check (coins >= 0),
  rhythm_notes bigint not null default 0 check (rhythm_notes >= 0),
  hoverboard_uses integer not null default 0 check (hoverboard_uses >= 0),
  mystery_boxes integer not null default 0 check (mystery_boxes >= 0),
  updated_at timestamptz not null default now()
);

-- Server-write-only verified paid entitlements (separate from local inventory).
create table if not exists public.player_entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('character', 'hoverboard', 'world', 'outfit', 'cosmetic', 'bundle')),
  item_id text not null,
  source_order_id text not null,
  granted_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);

-- Server-write-only purchase orders with unique provider order ID for idempotency.
create table if not exists public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('stripe', 'razorpay', 'apple_iap', 'google_play')),
  provider_order_id text not null unique,
  product_id text not null,
  status text not null check (status in ('pending', 'verified', 'failed', 'refunded')),
  amount_minor integer not null check (amount_minor >= 0),
  currency text not null,
  created_at timestamptz not null default now(),
  verified_at timestamptz
);

-- Webhook replay protection (prevents duplicate rewards / double processing).
create table if not exists public.processed_webhooks (
  event_id text primary key,
  provider text not null,
  processed_at timestamptz not null default now()
);

-- Audit log for guest-to-account progress migrations.
create table if not exists public.migration_audits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  guest_device_id text not null,
  summary jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.player_saves enable row level security;
alter table public.player_wallets enable row level security;
alter table public.player_entitlements enable row level security;
alter table public.purchase_orders enable row level security;
alter table public.processed_webhooks enable row level security;
alter table public.migration_audits enable row level security;

-- Profiles: authenticated users manage only their own row.
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = user_id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = user_id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Player saves: users read/write only their own save row.
-- Optimistic concurrency should enforce `WHERE revision = expected_revision` inside an RPC.
create policy "player_saves_select_own" on public.player_saves
  for select using (auth.uid() = user_id);
create policy "player_saves_insert_own" on public.player_saves
  for insert with check (auth.uid() = user_id);
create policy "player_saves_update_own" on public.player_saves
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Financial & entitlement tables: SELECT own only; writes restricted strictly to service role / Edge Functions.
create policy "player_wallets_select_own" on public.player_wallets
  for select using (auth.uid() = user_id);
create policy "player_entitlements_select_own" on public.player_entitlements
  for select using (auth.uid() = user_id);
create policy "purchase_orders_select_own" on public.purchase_orders
  for select using (auth.uid() = user_id);
create policy "migration_audits_select_own" on public.migration_audits
  for select using (auth.uid() = user_id);

-- `processed_webhooks` intentionally has NO client policies (service role only).

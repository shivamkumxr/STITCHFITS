-- StitchFits Phase 2+ Full Production Schema Migration
-- Preserves existing 20260904_stitchfits_init.sql tables and adds complete relational support.

-- 1. Extend products table for multi-platform affiliate links, Cloudinary IDs, slugs, and soft-deletion
alter table public.products
  add column if not exists slug text unique,
  add column if not exists platforms jsonb not null default '[]'::jsonb,
  add column if not exists image_public_ids text[] not null default '{}'::text[],
  add column if not exists is_active boolean not null default true;

create index if not exists products_slug_idx on public.products(slug);
create index if not exists products_active_idx on public.products(is_active, is_available);

-- Admin can read all products (including inactive/unavailable)
drop policy if exists "Admin can read all products" on public.products;
create policy "Admin can read all products"
on public.products
for select
to authenticated
using (public.is_admin(auth.uid()));

-- 2. Profiles update protection (users can edit full_name/avatar_url, cannot escalate role/tier)
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Allow service_role or Postgres superuser (auth.uid() is null) or active admins
  if auth.uid() is not null and not public.is_admin(auth.uid()) then
    if new.role is distinct from old.role then
      raise exception 'Only administrators can change user role';
    end if;
    if new.tier is distinct from old.tier then
      raise exception 'Only billing or administrators can change subscription tier';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_protect_privileged on public.profiles;
create trigger profiles_protect_privileged
before update on public.profiles
for each row
execute function public.protect_profile_privileged_fields();

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

drop policy if exists "Admins can read all profiles" on public.profiles;
create policy "Admins can read all profiles"
on public.profiles
for select
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Admins can update all profiles" on public.profiles;
create policy "Admins can update all profiles"
on public.profiles
for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- 3. Upgrade try_on_jobs lifecycle to ('pending', 'processing', 'completed', 'failed') + Cloudinary metadata
alter table public.try_on_jobs
  drop constraint if exists try_on_jobs_status_check;

update public.try_on_jobs
set status = case
  when status = 'queued' then 'pending'
  when status = 'done' then 'completed'
  else status
end
where status in ('queued', 'done');

alter table public.try_on_jobs
  alter column status set default 'pending',
  add constraint try_on_jobs_status_check
    check (status in ('pending', 'processing', 'completed', 'failed'));

alter table public.try_on_jobs
  add column if not exists garment_image_url text,
  add column if not exists input_public_id text,
  add column if not exists result_public_id text,
  add column if not exists provider_name text,
  add column if not exists provider_job_id text;

drop trigger if exists try_on_jobs_set_updated_at on public.try_on_jobs;
create trigger try_on_jobs_set_updated_at
before update on public.try_on_jobs
for each row
execute function public.set_updated_at();

drop policy if exists "Users can update own try-on jobs" on public.try_on_jobs;
create policy "Users can update own try-on jobs"
on public.try_on_jobs
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete own try-on jobs" on public.try_on_jobs;
create policy "Users can delete own try-on jobs"
on public.try_on_jobs
for delete
to authenticated
using (auth.uid() = user_id);

-- 4. wishlists table
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

alter table public.wishlists enable row level security;

create index if not exists wishlists_user_idx on public.wishlists(user_id, created_at desc);

drop policy if exists "Users can read own wishlist" on public.wishlists;
create policy "Users can read own wishlist"
on public.wishlists
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert own wishlist" on public.wishlists;
create policy "Users can insert own wishlist"
on public.wishlists
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can delete own wishlist" on public.wishlists;
create policy "Users can delete own wishlist"
on public.wishlists
for delete
to authenticated
using (auth.uid() = user_id);

-- 5. curated_looks table
create table if not exists public.curated_looks (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  tag text not null,
  title text not null,
  occasion text not null,
  description text not null,
  editorial_notes text not null default '',
  styling_tips text[] not null default '{}',
  model_image text not null,
  images text[] not null default '{}',
  model_alt text not null default '',
  tags text[] not null default '{}',
  items jsonb not null default '[]'::jsonb,
  is_available boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.curated_looks enable row level security;

create index if not exists curated_looks_slug_idx on public.curated_looks(slug);
create index if not exists curated_looks_occasion_idx on public.curated_looks(occasion);

drop trigger if exists curated_looks_set_updated_at on public.curated_looks;
create trigger curated_looks_set_updated_at
before update on public.curated_looks
for each row
execute function public.set_updated_at();

drop policy if exists "Public can read available curated looks" on public.curated_looks;
create policy "Public can read available curated looks"
on public.curated_looks
for select
using (is_available = true);

drop policy if exists "Admin can manage curated looks" on public.curated_looks;
create policy "Admin can manage curated looks"
on public.curated_looks
for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

-- 6. user_preferences table
create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  gender text check (gender is null or gender in ('Women', 'Men', 'Unisex')),
  preferred_sizes text[] not null default '{}',
  preferred_occasions text[] not null default '{}',
  style_preferences text[] not null default '{}',
  budget_max integer check (budget_max is null or budget_max > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;

drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at
before update on public.user_preferences
for each row
execute function public.set_updated_at();

drop policy if exists "Users can read own preferences" on public.user_preferences;
create policy "Users can read own preferences"
on public.user_preferences
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert own preferences" on public.user_preferences;
create policy "Users can insert own preferences"
on public.user_preferences
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can update own preferences" on public.user_preferences;
create policy "Users can update own preferences"
on public.user_preferences
for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- 7. stylist_sessions & stylist_messages tables
create table if not exists public.stylist_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'New Styling Session',
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.stylist_sessions enable row level security;
create index if not exists stylist_sessions_user_idx on public.stylist_sessions(user_id, updated_at desc);

drop trigger if exists stylist_sessions_set_updated_at on public.stylist_sessions;
create trigger stylist_sessions_set_updated_at
before update on public.stylist_sessions
for each row
execute function public.set_updated_at();

drop policy if exists "Users can manage own stylist sessions" on public.stylist_sessions;
create policy "Users can manage own stylist sessions"
on public.stylist_sessions
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create table if not exists public.stylist_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.stylist_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null,
  tool_calls jsonb not null default '[]'::jsonb,
  product_ids uuid[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.stylist_messages enable row level security;
create index if not exists stylist_messages_session_idx on public.stylist_messages(session_id, created_at asc);

drop policy if exists "Users can manage own stylist messages" on public.stylist_messages;
create policy "Users can manage own stylist messages"
on public.stylist_messages
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- 8. ai_usage_logs & admin audit_logs tables
create table if not exists public.ai_usage_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  endpoint text not null,
  model text not null,
  status text not null check (status in ('success', 'fallback', 'error', 'rate_limited')),
  latency_ms integer,
  created_at timestamptz not null default now()
);

alter table public.ai_usage_logs enable row level security;
create index if not exists ai_usage_logs_created_idx on public.ai_usage_logs(created_at desc);
create index if not exists ai_usage_logs_endpoint_idx on public.ai_usage_logs(endpoint);

drop policy if exists "Admins can read AI usage logs" on public.ai_usage_logs;
create policy "Admins can read AI usage logs"
on public.ai_usage_logs
for select
to authenticated
using (public.is_admin(auth.uid()));

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text not null,
  target_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;
create index if not exists audit_logs_created_idx on public.audit_logs(created_at desc);

drop policy if exists "Admins can read audit logs" on public.audit_logs;
create policy "Admins can read audit logs"
on public.audit_logs
for select
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Admins can insert audit logs" on public.audit_logs;
create policy "Admins can insert audit logs"
on public.audit_logs
for insert
to authenticated
with check (public.is_admin(auth.uid()));

-- Admins can read all product_events and vton_usage for analytics
drop policy if exists "Admins can read all product events" on public.product_events;
create policy "Admins can read all product events"
on public.product_events
for select
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Admins can read all vton usage" on public.vton_usage;
create policy "Admins can read all vton usage"
on public.vton_usage
for select
to authenticated
using (public.is_admin(auth.uid()));

-- Allow anonymous or authenticated event tracking via server/service role, and authenticated direct inserts
drop policy if exists "Users can insert own events" on public.product_events;
create policy "Users can insert own events"
on public.product_events
for insert
to authenticated
with check (auth.uid() = user_id);

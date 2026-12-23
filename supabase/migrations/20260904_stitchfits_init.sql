-- =====================================================================
-- StitchFits Production Database Migration (corrected)
-- Fix tags: [FIX-1] ... [FIX-9] map to the review points.
-- =====================================================================

-- ---------------------------------------------------------------------
-- Extensions
-- Supabase convention: extensions live in the `extensions` schema.
-- (gen_random_uuid() is built into Postgres 13+, pgcrypto kept for safety.)
-- ---------------------------------------------------------------------
create schema if not exists extensions;
create extension if not exists pg_trgm  with schema extensions;
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------
-- [FIX-1] IMMUTABLE wrapper for array_to_string.
-- Generated columns and expression indexes need IMMUTABLE expressions;
-- array_to_string is only STABLE. Safe here because elements are plain text.
-- Must be created BEFORE the products table.
-- ---------------------------------------------------------------------
create or replace function public.immutable_array_to_string(arr text[], sep text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select pg_catalog.array_to_string(arr, sep)
$$;

-- ---------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  tier text not null default 'free' check (tier in ('free', 'pro')),
  razorpay_customer_id text,
  razorpay_subscription_id text,
  subscription_status text not null default 'inactive',
  current_period_end timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- ---------------------------------------------------------------------
-- 2. products
-- ---------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  brand text,
  gender text,
  category text,
  subcategory text,
  occasion text,
  colors text[] not null default '{}',
  sizes text[] not null default '{}',
  tags text[] not null default '{}',
  price integer not null check (price >= 0),
  mrp integer check (mrp is null or mrp >= price),
  stock integer not null default 0,
  is_available boolean not null default true,
  is_affiliate boolean not null default false,
  affiliate_link text,
  image_urls text[] not null default '{}',
  thumbnail_url text,
  popularity_score numeric not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- [FIX-1] uses public.immutable_array_to_string instead of array_to_string
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(category, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(subcategory, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(public.immutable_array_to_string(colors, ' '), '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(public.immutable_array_to_string(tags, ' '), '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(occasion, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'D')
  ) stored
);

alter table public.products enable row level security;

create index if not exists products_search_idx        on public.products using gin(search_vector);
create index if not exists products_title_trgm_idx    on public.products using gin(title gin_trgm_ops);
-- [FIX-9] trigram indexes so ilike '%...%' in search_products is indexed
create index if not exists products_category_trgm_idx    on public.products using gin(category gin_trgm_ops);
create index if not exists products_subcategory_trgm_idx on public.products using gin(subcategory gin_trgm_ops);
create index if not exists products_tags_trgm_idx
  on public.products using gin (public.immutable_array_to_string(tags, ' ') gin_trgm_ops);
create index if not exists products_tags_idx          on public.products using gin(tags);
create index if not exists products_colors_idx        on public.products using gin(colors);
create index if not exists products_sizes_idx         on public.products using gin(sizes);
create index if not exists products_category_idx      on public.products(category);
create index if not exists products_subcategory_idx   on public.products(subcategory);
create index if not exists products_gender_idx        on public.products(gender);
create index if not exists products_price_idx         on public.products(price);
create index if not exists products_created_at_idx    on public.products(created_at desc);

-- [FIX-9] boolean index is near-useless; partial index is better
drop index if exists public.products_available_idx;
create index if not exists products_available_created_idx
  on public.products(created_at desc) where is_available;

-- ---------------------------------------------------------------------
-- 3. product_events
-- ---------------------------------------------------------------------
create table if not exists public.product_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  session_id text,
  product_id uuid references public.products(id) on delete cascade,
  event_type text not null check (
    event_type in (
      'view',
      'cart',
      'wishlist',
      'affiliate_click',
      'try_on',
      'purchase',
      'search_click'
    )
  ),
  created_at timestamptz not null default now()
);

alter table public.product_events enable row level security;

create index if not exists product_events_product_idx on public.product_events(product_id, created_at desc);
create index if not exists product_events_user_idx    on public.product_events(user_id, created_at desc);
create index if not exists product_events_type_idx    on public.product_events(event_type);

-- ---------------------------------------------------------------------
-- 4. try_on_jobs
-- ---------------------------------------------------------------------
create table if not exists public.try_on_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  status text not null default 'queued' check (status in ('queued', 'processing', 'done', 'failed')),
  priority integer not null default 10,
  input_image_url text not null,
  result_image_url text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.try_on_jobs enable row level security;

create index if not exists try_on_jobs_queue_idx on public.try_on_jobs(status, priority asc, created_at asc);
create index if not exists try_on_jobs_user_idx  on public.try_on_jobs(user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 5. vton_usage
-- ---------------------------------------------------------------------
create table if not exists public.vton_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.try_on_jobs(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.vton_usage enable row level security;

create index if not exists vton_usage_user_date_idx on public.vton_usage(user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6. orders
-- ---------------------------------------------------------------------
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  razorpay_order_id text unique,
  razorpay_payment_id text,
  amount integer not null,
  currency text not null default 'INR',
  status text not null default 'created',
  idempotency_key text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders enable row level security;

-- ---------------------------------------------------------------------
-- 7. payments
-- ---------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  razorpay_payment_id text unique,
  razorpay_order_id text,
  razorpay_subscription_id text,
  amount integer not null,
  currency text not null default 'INR',
  status text not null,
  raw_event jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.payments enable row level security;

create index if not exists payments_user_idx         on public.payments(user_id, created_at desc);
create index if not exists payments_subscription_idx on public.payments(razorpay_subscription_id);

-- ---------------------------------------------------------------------
-- 8. recommendation_cache (RLS on, no policies => service-role only)
-- ---------------------------------------------------------------------
create table if not exists public.recommendation_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text unique not null,
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.recommendation_cache enable row level security;

-- =====================================================================
-- Helper functions and triggers
-- =====================================================================

create or replace function public.is_admin(user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = user_id
      and role = 'admin'
  );
$$;

-- [FIX-9] is_admin is only needed by RLS policies for logged-in users;
-- don't let anon probe "is this uuid an admin?" via RPC.
revoke execute on function public.is_admin(uuid) from public, anon;
grant  execute on function public.is_admin(uuid) to authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', '')
  )
  on conflict (id) do update
  set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

create or replace function public.log_vton_usage()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.vton_usage (user_id, job_id)
  values (new.user_id, new.id);

  return new;
end;
$$;

drop trigger if exists on_try_on_created on public.try_on_jobs;

create trigger on_try_on_created
after insert on public.try_on_jobs
for each row
execute function public.log_vton_usage();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- [FIX-9] updated_at triggers on ALL tables that have the column
drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row execute function public.set_updated_at();

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists try_on_jobs_set_updated_at on public.try_on_jobs;
create trigger try_on_jobs_set_updated_at
before update on public.try_on_jobs
for each row execute function public.set_updated_at();

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at
before update on public.orders
for each row execute function public.set_updated_at();

-- =====================================================================
-- Row Level Security policies
-- =====================================================================

-- ---- profiles -------------------------------------------------------
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

-- [FIX-7] Users may edit their own profile, but ONLY harmless columns.
-- Column-level grant blocks role / tier / subscription_* / razorpay_* edits.
drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
on public.profiles
for update
to authenticated
using (auth.uid() = id)
with check (auth.uid() = id);

revoke update on public.profiles from anon, authenticated;
grant  update (full_name, avatar_url) on public.profiles to authenticated;

-- ---- products -------------------------------------------------------
drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
on public.products
for select
using (is_available = true);

-- [FIX-4] Admin must be able to SEE hidden products, otherwise
-- UPDATE/DELETE (which also need SELECT visibility) can't touch them.
drop policy if exists "Admin can read all products" on public.products;
create policy "Admin can read all products"
on public.products
for select
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists "Admin can insert products" on public.products;
create policy "Admin can insert products"
on public.products
for insert
to authenticated
with check (public.is_admin(auth.uid()));

drop policy if exists "Admin can update products" on public.products;
create policy "Admin can update products"
on public.products
for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists "Admin can delete products" on public.products;
create policy "Admin can delete products"
on public.products
for delete
to authenticated
using (public.is_admin(auth.uid()));

-- ---- product_events -------------------------------------------------
-- [FIX-5] Client can only write low-value engagement events.
-- 'purchase', 'affiliate_click', 'try_on' must be written server-side
-- (service role bypasses RLS).
drop policy if exists "Users can insert own events" on public.product_events;
create policy "Users can insert own events"
on public.product_events
for insert
to authenticated
with check (
  auth.uid() = user_id
  and event_type in ('view', 'cart', 'wishlist', 'search_click')
);

drop policy if exists "Users can read own events" on public.product_events;
create policy "Users can read own events"
on public.product_events
for select
to authenticated
using (auth.uid() = user_id);

-- OPTIONAL: anonymous tracking via session_id (uncomment only if you want it;
-- remember anon inserts are spammable, so rate-limit at the edge).
-- drop policy if exists "Anon can insert view events" on public.product_events;
-- create policy "Anon can insert view events"
-- on public.product_events
-- for insert
-- to anon
-- with check (
--   user_id is null
--   and session_id is not null
--   and length(session_id) <= 64
--   and event_type in ('view', 'search_click')
-- );

-- ---- try_on_jobs ----------------------------------------------------
drop policy if exists "Users can read own try-on jobs" on public.try_on_jobs;
create policy "Users can read own try-on jobs"
on public.try_on_jobs
for select
to authenticated
using (auth.uid() = user_id);

-- [FIX-6] Client can only create a plain queued, default-priority job.
-- Pro-tier priority, status changes and result_image_url are server-side only.
drop policy if exists "Users can insert own try-on jobs" on public.try_on_jobs;
create policy "Users can insert own try-on jobs"
on public.try_on_jobs
for insert
to authenticated
with check (
  auth.uid() = user_id
  and status = 'queued'
  and priority = 10
  and result_image_url is null
  and error_message is null
);

-- ---- vton_usage / orders / payments ---------------------------------
drop policy if exists "Users can read own usage" on public.vton_usage;
create policy "Users can read own usage"
on public.vton_usage
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can read own orders" on public.orders;
create policy "Users can read own orders"
on public.orders
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can read own payments" on public.payments;
create policy "Users can read own payments"
on public.payments
for select
to authenticated
using (auth.uid() = user_id);

-- =====================================================================
-- Required Postgres functions
-- =====================================================================

-- 1. search_products
-- [FIX-2] rank cast to real (ts_rank + similarity*0.2 is double precision)
-- [FIX-9] LIKE wildcards (% _ \) in user input are escaped
-- [FIX-9] search_path includes `extensions` so similarity() resolves
-- [FIX-9] limit clamped to 1..100 (public RPC)
create or replace function public.search_products(
  query_text text default '',
  category_filter text default null,
  gender_filter text default null,
  subcategory_filter text default null,
  max_price integer default null,
  limit_count integer default 24
)
returns table (
  id uuid,
  title text,
  description text,
  brand text,
  gender text,
  category text,
  subcategory text,
  occasion text,
  colors text[],
  sizes text[],
  tags text[],
  price integer,
  mrp integer,
  stock integer,
  is_available boolean,
  is_affiliate boolean,
  affiliate_link text,
  image_urls text[],
  thumbnail_url text,
  rank real
)
language sql
stable
set search_path = public, extensions
as $$
  with q as (
    select
      nullif(trim(query_text), '') as txt,
      '%' || replace(replace(replace(trim(coalesce(query_text, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat
  )
  select
    p.id,
    p.title,
    p.description,
    p.brand,
    p.gender,
    p.category,
    p.subcategory,
    p.occasion,
    p.colors,
    p.sizes,
    p.tags,
    p.price,
    p.mrp,
    p.stock,
    p.is_available,
    p.is_affiliate,
    p.affiliate_link,
    p.image_urls,
    p.thumbnail_url,
    (
      case
        when q.txt is null then 0.1
        else
          ts_rank(p.search_vector, websearch_to_tsquery('simple', q.txt))
          + similarity(p.title, q.txt) * 0.2
      end
    )::real as rank
  from public.products p
  cross join q
  where
    p.is_available = true
    and (
      q.txt is null
      or p.search_vector @@ websearch_to_tsquery('simple', q.txt)
      or p.title ilike q.pat
      or public.immutable_array_to_string(p.tags, ' ') ilike q.pat
      or p.category ilike q.pat
      or p.subcategory ilike q.pat
    )
    and (category_filter is null or p.category = category_filter)
    and (gender_filter is null or p.gender = gender_filter)
    and (subcategory_filter is null or p.subcategory = subcategory_filter)
    and (max_price is null or p.price <= max_price)
  order by
    rank desc,
    p.popularity_score desc,
    p.created_at desc
  limit least(greatest(coalesce(limit_count, 24), 1), 100);
$$;

-- 2. trending_products
-- [FIX-3] SECURITY DEFINER so the score uses ALL users' events (global trending),
-- not just the caller's own rows. Still returns only is_available products.
create or replace function public.trending_products(
  limit_count integer default 12
)
returns setof public.products
language sql
stable
security definer
set search_path = public
as $$
  select p.*
  from public.products p
  left join (
    select
      product_id,
      sum(
        case event_type
          when 'purchase' then 6
          when 'affiliate_click' then 4
          when 'cart' then 3
          when 'try_on' then 3
          when 'wishlist' then 2
          when 'view' then 1
          when 'search_click' then 1
          else 0
        end
      ) as score
    from public.product_events
    where created_at > now() - interval '7 days'
    group by product_id
  ) e on e.product_id = p.id
  where p.is_available = true
  order by coalesce(e.score, 0) desc, p.popularity_score desc, p.created_at desc
  limit least(greatest(coalesce(limit_count, 12), 1), 100);
$$;

-- 3. similar_products
-- [FIX-8] weights are now ADDITIVE (single score expression), not lexicographic.
-- Every term is coalesced so a NULL occasion/category can't null-out the score.
create or replace function public.similar_products(
  base_id uuid,
  limit_count integer default 12
)
returns setof public.products
language sql
stable
set search_path = public
as $$
  with base as (
    select *
    from public.products
    where id = base_id
  )
  select p.*
  from public.products p
  cross join base
  where
    p.id <> base.id
    and p.is_available = true
    and (
      p.category = base.category
      or p.subcategory = base.subcategory
      or p.colors && base.colors
      or p.tags && base.tags
      or p.occasion = base.occasion
    )
  order by
    (
      coalesce((p.category    = base.category)::int,    0) * 2.0 +
      coalesce((p.subcategory = base.subcategory)::int, 0) * 2.0 +
      coalesce((p.colors && base.colors)::int,          0) * 1.5 +
      coalesce((p.tags   && base.tags)::int,            0) * 1.5 +
      coalesce((p.occasion    = base.occasion)::int,    0) * 1.0
    ) desc,
    p.popularity_score desc,
    p.created_at desc
  limit least(greatest(coalesce(limit_count, 12), 1), 100);
$$;
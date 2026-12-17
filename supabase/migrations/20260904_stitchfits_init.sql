-- StitchFits Production Database Migration
-- Extensions
create extension if not exists pg_trgm;
create extension if not exists pgcrypto;

-- 1. profiles table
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

-- 2. products table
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
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(category, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(subcategory, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(colors, ' '), '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(array_to_string(tags, ' '), '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(occasion, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'D')
  ) stored
);

alter table public.products enable row level security;

create index if not exists products_search_idx on public.products using gin(search_vector);
create index if not exists products_title_trgm_idx on public.products using gin(title gin_trgm_ops);
create index if not exists products_tags_idx on public.products using gin(tags);
create index if not exists products_colors_idx on public.products using gin(colors);
create index if not exists products_sizes_idx on public.products using gin(sizes);
create index if not exists products_category_idx on public.products(category);
create index if not exists products_subcategory_idx on public.products(subcategory);
create index if not exists products_gender_idx on public.products(gender);
create index if not exists products_price_idx on public.products(price);
create index if not exists products_available_idx on public.products(is_available);
create index if not exists products_created_at_idx on public.products(created_at desc);

-- 3. product_events table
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
create index if not exists product_events_user_idx on public.product_events(user_id, created_at desc);
create index if not exists product_events_type_idx on public.product_events(event_type);

-- 4. try_on_jobs table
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
create index if not exists try_on_jobs_user_idx on public.try_on_jobs(user_id, created_at desc);

-- 5. vton_usage table
create table if not exists public.vton_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id uuid references public.try_on_jobs(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.vton_usage enable row level security;

create index if not exists vton_usage_user_date_idx on public.vton_usage(user_id, created_at desc);

-- 6. orders table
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

-- 7. payments table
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

create index if not exists payments_user_idx on public.payments(user_id, created_at desc);
create index if not exists payments_subscription_idx on public.payments(razorpay_subscription_id);

-- 8. recommendation_cache table
create table if not exists public.recommendation_cache (
  id uuid primary key default gen_random_uuid(),
  cache_key text unique not null,
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.recommendation_cache enable row level security;

-- Helper functions and triggers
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
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_set_updated_at on public.products;

create trigger products_set_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

drop trigger if exists profiles_set_updated_at on public.profiles;

create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

-- Row Level Security policies
drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile"
on public.profiles
for select
to authenticated
using (auth.uid() = id);

drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
on public.products
for select
using (is_available = true);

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

drop policy if exists "Users can insert own events" on public.product_events;
create policy "Users can insert own events"
on public.product_events
for insert
to authenticated
with check (auth.uid() = user_id);

drop policy if exists "Users can read own events" on public.product_events;
create policy "Users can read own events"
on public.product_events
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can read own try-on jobs" on public.try_on_jobs;
create policy "Users can read own try-on jobs"
on public.try_on_jobs
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert own try-on jobs" on public.try_on_jobs;
create policy "Users can insert own try-on jobs"
on public.try_on_jobs
for insert
to authenticated
with check (auth.uid() = user_id);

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

-- Required Postgres functions
-- 1. search_products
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
as $$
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
    case
      when query_text is null or query_text = '' then 0.1
      else (
        ts_rank(
          p.search_vector,
          websearch_to_tsquery('simple', query_text)
        ) + similarity(p.title, query_text) * 0.2
      )
    end as rank
  from public.products p
  where
    p.is_available = true
    and (
      query_text is null
      or query_text = ''
      or p.search_vector @@ websearch_to_tsquery('simple', query_text)
      or p.title ilike '%' || query_text || '%'
      or p.tags::text ilike '%' || query_text || '%'
      or p.category ilike '%' || query_text || '%'
      or p.subcategory ilike '%' || query_text || '%'
    )
    and (category_filter is null or p.category = category_filter)
    and (gender_filter is null or p.gender = gender_filter)
    and (subcategory_filter is null or p.subcategory = subcategory_filter)
    and (max_price is null or p.price <= max_price)
  order by
    rank desc,
    p.popularity_score desc,
    p.created_at desc
  limit limit_count;
$$;

-- 2. trending_products
create or replace function public.trending_products(
  limit_count integer default 12
)
returns setof public.products
language sql
stable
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
  limit limit_count;
$$;

-- 3. similar_products
create or replace function public.similar_products(
  base_id uuid,
  limit_count integer default 12
)
returns setof public.products
language sql
stable
as $$
  with base as (
    select *
    from public.products
    where id = base_id
  )
  select p.*
  from public.products p, base
  where
    p.id != base.id
    and p.is_available = true
    and (
      p.category = base.category
      or p.subcategory = base.subcategory
      or p.colors && base.colors
      or p.tags && base.tags
      or p.occasion = base.occasion
    )
  order by
    case when p.category = base.category then 2 else 0 end desc,
    case when p.subcategory = base.subcategory then 2 else 0 end desc,
    case when p.colors && base.colors then 1.5 else 0 end desc,
    case when p.tags && base.tags then 1.5 else 0 end desc,
    case when p.occasion = base.occasion then 1 else 0 end desc,
    p.popularity_score desc,
    p.created_at desc
  limit limit_count;
$$;

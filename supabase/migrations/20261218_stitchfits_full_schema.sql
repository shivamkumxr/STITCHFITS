-- =====================================================================
-- StitchFits Phase 2+ Full Production Schema Migration (corrected)
-- Runs AFTER the init migration (stitchfits_migration_fixed.sql).
-- Tags: [P2-n] = issue numbers from the review.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Extend products: slug, platforms, Cloudinary ids, soft-delete flag
-- ---------------------------------------------------------------------
alter table public.products
  add column if not exists slug text unique,
  add column if not exists platforms jsonb not null default '[]'::jsonb,
  add column if not exists image_public_ids text[] not null default '{}'::text[],
  add column if not exists is_active boolean not null default true;

-- [P2-9] platforms must be a JSON array
alter table public.products
  drop constraint if exists products_platforms_is_array;
alter table public.products
  add constraint products_platforms_is_array check (jsonb_typeof(platforms) = 'array');

-- [P2-9] Backfill slugs for existing rows (UNIQUE already creates the slug index,
-- so no separate products_slug_idx). This also bumps updated_at on those rows.
update public.products
set slug = coalesce(
             nullif(trim(both '-' from lower(regexp_replace(title, '[^a-zA-Z0-9]+', '-', 'g'))), ''),
             'product'
           ) || '-' || substr(id::text, 1, 8)
where slug is null;

-- [P2-9] Redundant / low-value indexes replaced by one partial index that
-- matches the public visibility rule (is_available AND is_active).
drop index if exists public.products_slug_idx;
drop index if exists public.products_active_idx;
drop index if exists public.products_available_created_idx;
create index if not exists products_visible_created_idx
  on public.products(created_at desc)
  where is_available and is_active;

-- [P2-1] Soft-deleted (is_active = false) products must NOT be public.
drop policy if exists "Public can read available products" on public.products;
create policy "Public can read available products"
on public.products
for select
using (is_available = true and is_active = true);

-- Admin can read all products (including inactive/unavailable)
drop policy if exists "Admin can read all products" on public.products;
create policy "Admin can read all products"
on public.products
for select
to authenticated
using (public.is_admin(auth.uid()));

-- ---------------------------------------------------------------------
-- 2. Profiles update protection
-- [P2-2] Column-level grants are the primary guard: a user can only ever
-- touch full_name / avatar_url. This covers role, tier, subscription_status,
-- current_period_end and razorpay_* (the trigger alone only covered role+tier).
-- ---------------------------------------------------------------------
revoke update on public.profiles from anon, authenticated;
grant  update (full_name, avatar_url) on public.profiles to authenticated;

-- Defense-in-depth trigger: if someone later widens the grants, non-admins
-- still cannot touch any privileged column. service_role / direct DB
-- connections (auth.uid() is null) are allowed.
create or replace function public.protect_profile_privileged_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    if not public.is_admin(auth.uid()) then
      if new.role is distinct from old.role then
        raise exception 'Only administrators can change user role';
      end if;
      if new.tier is distinct from old.tier
         or new.subscription_status is distinct from old.subscription_status
         or new.current_period_end is distinct from old.current_period_end
         or new.razorpay_customer_id is distinct from old.razorpay_customer_id
         or new.razorpay_subscription_id is distinct from old.razorpay_subscription_id then
        raise exception 'Billing fields can only be changed by the billing system or administrators';
      end if;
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

-- [P2-2] Removed "Admins can update all profiles": with column grants it could
-- never change role/tier from the client anyway. Admin changes go through the
-- audited RPC admin_update_user_access() defined at the bottom of this file.
drop policy if exists "Admins can update all profiles" on public.profiles;

-- ---------------------------------------------------------------------
-- 3. try_on_jobs lifecycle: pending | processing | completed | failed
-- ---------------------------------------------------------------------
alter table public.try_on_jobs
  drop constraint if exists try_on_jobs_status_check;

update public.try_on_jobs
set status = case
  when status = 'queued' then 'pending'
  when status = 'done'   then 'completed'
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

-- [P2-3] Init insert policy required status = 'queued', which the new check
-- constraint forbids => every client insert would fail. Re-created for 'pending'
-- and extended to the new provider/result columns.
drop policy if exists "Users can insert own try-on jobs" on public.try_on_jobs;
create policy "Users can insert own try-on jobs"
on public.try_on_jobs
for insert
to authenticated
with check (
  auth.uid() = user_id
  and status = 'pending'
  and priority = 10
  and result_image_url is null
  and result_public_id is null
  and error_message is null
  and provider_name is null
  and provider_job_id is null
);

-- [P2-4] REMOVED "Users can update own try-on jobs": it let a user set
-- status='completed', priority=0 or any result_image_url on their own job.
-- Workers update jobs with the service role.
drop policy if exists "Users can update own try-on jobs" on public.try_on_jobs;

-- [P2-5] Users may delete only FINISHED jobs, and deleting a job no longer
-- wipes its vton_usage row (quota bypass), see FK change below.
drop policy if exists "Users can delete own try-on jobs" on public.try_on_jobs;
create policy "Users can delete own try-on jobs"
on public.try_on_jobs
for delete
to authenticated
using (auth.uid() = user_id and status in ('completed', 'failed'));

-- [P2-5] vton_usage.job_id was ON DELETE CASCADE: delete job => usage row gone =>
-- free-tier quota resets. Keep the usage row, just null the job link.
-- (Quota is counted by user_id + created_at, so counts stay correct.)
alter table public.vton_usage
  drop constraint if exists vton_usage_job_id_fkey;
alter table public.vton_usage
  add constraint vton_usage_job_id_fkey
  foreign key (job_id) references public.try_on_jobs(id) on delete set null;

-- ---------------------------------------------------------------------
-- 4. wishlists
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 5. curated_looks
-- ---------------------------------------------------------------------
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

-- [P2-9] slug is UNIQUE => index already exists; no extra curated_looks_slug_idx
drop index if exists public.curated_looks_slug_idx;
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

-- ---------------------------------------------------------------------
-- 6. user_preferences
-- (note: products.gender is free text; keep app values in sync with
--  'Women' | 'Men' | 'Unisex' or filters will silently miss)
-- ---------------------------------------------------------------------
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

-- ---------------------------------------------------------------------
-- 7. stylist_sessions & stylist_messages
-- ---------------------------------------------------------------------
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

-- [P2-6] "for all" with only user_id = auth.uid() let a user insert messages
-- into someone else's session. Split policies; insert must target OWN session.
-- Messages are immutable (no update policy).
drop policy if exists "Users can manage own stylist messages" on public.stylist_messages;

drop policy if exists "Users can read own stylist messages" on public.stylist_messages;
create policy "Users can read own stylist messages"
on public.stylist_messages
for select
to authenticated
using (auth.uid() = user_id);

drop policy if exists "Users can insert own stylist messages" on public.stylist_messages;
create policy "Users can insert own stylist messages"
on public.stylist_messages
for insert
to authenticated
with check (
  auth.uid() = user_id
  and exists (
    select 1
    from public.stylist_sessions s
    where s.id = stylist_messages.session_id
      and s.user_id = auth.uid()
  )
);

drop policy if exists "Users can delete own stylist messages" on public.stylist_messages;
create policy "Users can delete own stylist messages"
on public.stylist_messages
for delete
to authenticated
using (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- 8. ai_usage_logs & audit_logs
-- (ai_usage_logs inserts: service role only)
-- ---------------------------------------------------------------------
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
create index if not exists ai_usage_logs_created_idx  on public.ai_usage_logs(created_at desc);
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

-- [P2-7] Admin could previously write a log row with ANY actor_id (forged trail).
-- No update/delete policies => audit log is append-only for clients.
drop policy if exists "Admins can insert audit logs" on public.audit_logs;
create policy "Admins can insert audit logs"
on public.audit_logs
for insert
to authenticated
with check (public.is_admin(auth.uid()) and actor_id = auth.uid());

-- Admin analytics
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

-- [P2-8] REGRESSION FIX: the original last block re-created this policy with
-- only (auth.uid() = user_id), undoing the event_type restriction. Clients can
-- write low-value events only; purchase / affiliate_click / try_on are written
-- server-side (service role).
drop policy if exists "Users can insert own events" on public.product_events;
create policy "Users can insert own events"
on public.product_events
for insert
to authenticated
with check (
  auth.uid() = user_id
  and event_type in ('view', 'cart', 'wishlist', 'search_click')
);

-- ---------------------------------------------------------------------
-- 9. Admin RPC: audited role / tier changes (replaces the admin UPDATE policy)
-- ---------------------------------------------------------------------
create or replace function public.admin_update_user_access(
  target_user uuid,
  new_role text default null,
  new_tier text default null
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  result public.profiles;
begin
  if auth.uid() is null or not public.is_admin(auth.uid()) then
    raise exception 'Admin only' using errcode = '42501';
  end if;

  if new_role is not null and target_user = auth.uid() then
    raise exception 'Admins cannot change their own role';
  end if;

  update public.profiles
  set role = coalesce(new_role, role),
      tier = coalesce(new_tier, tier)
  where id = target_user
  returning * into result;

  if not found then
    raise exception 'User not found';
  end if;

  insert into public.audit_logs (actor_id, action, target_type, target_id, metadata)
  values (
    auth.uid(),
    'update_user_access',
    'profile',
    target_user::text,
    jsonb_build_object('role', new_role, 'tier', new_tier)
  );

  return result;
end;
$$;

revoke execute on function public.admin_update_user_access(uuid, text, text) from public, anon;
grant  execute on function public.admin_update_user_access(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------
-- 10. Re-create product functions so they respect is_active  [P2-1]
-- ---------------------------------------------------------------------

-- search_products now also returns slug + platforms (needed for product links),
-- so the OUT columns change => the old signature must be dropped first.
drop function if exists public.search_products(text, text, text, text, integer, integer);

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
  slug text,
  platforms jsonb,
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
    p.slug,
    p.platforms,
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
    and p.is_active = true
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

-- SECURITY DEFINER bypasses RLS, so visibility is enforced explicitly here.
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
    and p.is_active = true
  order by coalesce(e.score, 0) desc, p.popularity_score desc, p.created_at desc
  limit least(greatest(coalesce(limit_count, 12), 1), 100);
$$;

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
    and p.is_active = true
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
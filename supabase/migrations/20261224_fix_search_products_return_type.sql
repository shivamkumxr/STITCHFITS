-- =====================================================================
-- Additive Migration: Safely recreate public.search_products return type
-- Fixes: SQLSTATE 42P13 (cannot change return type of existing function)
--
-- Background:
--   20260904_stitchfits_init.sql defined search_products with 20 OUT
--   columns (ending in `rank real`).
--   20261218_stitchfits_full_schema.sql added `slug text` and
--   `platforms jsonb` (22 OUT columns) and `p.is_active = true`.
--   Running CREATE OR REPLACE with a different RETURNS TABLE row type
--   triggers SQLSTATE 42P13.
--
-- Safety:
--   - Wrapped in a transaction so DROP + CREATE + GRANT apply atomically.
--   - Exact 6-argument signature only; NO CASCADE (aborts cleanly if any
--     dependent DB view/rule/function references this function).
--   - Preserves the updated 22-column return schema (incl. slug,
--     platforms, rank real) and active-product filtering (is_active).
--   - Restores explicit EXECUTE grants for anon, authenticated, and
--     service_role (revoking broad PUBLIC execute).
-- =====================================================================

begin;

drop function if exists public.search_products(
  text,
  text,
  text,
  text,
  integer,
  integer
);

create function public.search_products(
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
      or p.title ilike q.pat escape '\'
      or public.immutable_array_to_string(p.tags, ' ') ilike q.pat escape '\'
      or p.category ilike q.pat escape '\'
      or p.subcategory ilike q.pat escape '\'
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

revoke execute on function public.search_products(
  text,
  text,
  text,
  text,
  integer,
  integer
) from public;

grant execute on function public.search_products(
  text,
  text,
  text,
  text,
  integer,
  integer
) to anon, authenticated, service_role;

commit;

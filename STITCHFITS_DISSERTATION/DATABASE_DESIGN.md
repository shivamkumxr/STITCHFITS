# Database Design

The STITCHFITS database schema is defined in `supabase/migrations/20260904_stitchfits_init.sql` for **PostgreSQL** (hosted on Supabase), enabling extensions `pg_trgm` (trigram similarity matching) and `pgcrypto` (`gen_random_uuid()`). All 8 tables enable **Row-Level Security (RLS)**.

---

## 1. Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    AUTH_USERS ||--|| PROFILES : "1:1 (handle_new_user trigger)"
    AUTH_USERS ||--o{ PRODUCT_EVENTS : "logs (nullable)"
    AUTH_USERS ||--o{ TRY_ON_JOBS : "submits"
    AUTH_USERS ||--o{ VTON_USAGE : "consumes"
    AUTH_USERS ||--o{ ORDERS : "places (nullable)"
    AUTH_USERS ||--o{ PAYMENTS : "initiates (nullable)"

    PRODUCTS ||--o{ PRODUCT_EVENTS : "tracked in"
    PRODUCTS ||--o{ TRY_ON_JOBS : "referenced by (nullable)"
    TRY_ON_JOBS ||--o| VTON_USAGE : "logs (on_try_on_created trigger)"

    PROFILES {
        uuid id PK "FK -> auth.users(id)"
        text email
        text full_name
        text avatar_url
        text role "user | admin"
        text tier "free | pro"
        text razorpay_customer_id
        text razorpay_subscription_id
        text subscription_status
        timestamptz current_period_end
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCTS {
        uuid id PK
        text title
        text description
        text brand
        text gender
        text category
        text subcategory
        text occasion
        text_array colors
        text_array sizes
        text_array tags
        integer price "in paise >= 0"
        integer mrp "nullable >= price"
        integer stock
        boolean is_available
        boolean is_affiliate
        text affiliate_link
        text_array image_urls
        text thumbnail_url
        numeric popularity_score
        tsvector search_vector "generated stored"
        timestamptz created_at
        timestamptz updated_at
    }

    PRODUCT_EVENTS {
        uuid id PK
        uuid user_id FK "-> auth.users(id)"
        text session_id
        uuid product_id FK "-> products(id)"
        text event_type "view|cart|wishlist|affiliate_click|try_on|purchase|search_click"
        timestamptz created_at
    }

    TRY_ON_JOBS {
        uuid id PK
        uuid user_id FK "-> auth.users(id)"
        uuid product_id FK "-> products(id)"
        text status "queued|processing|done|failed"
        integer priority "1=pro, 10=free"
        text input_image_url
        text result_image_url
        text error_message
        timestamptz created_at
        timestamptz updated_at
    }

    VTON_USAGE {
        uuid id PK
        uuid user_id FK "-> auth.users(id)"
        uuid job_id FK "-> try_on_jobs(id)"
        timestamptz created_at
    }

    ORDERS {
        uuid id PK
        uuid user_id FK "-> auth.users(id)"
        text razorpay_order_id UK
        text razorpay_payment_id
        integer amount
        text currency "default INR"
        text status "default created"
        text idempotency_key UK
        timestamptz created_at
        timestamptz updated_at
    }

    PAYMENTS {
        uuid id PK
        uuid user_id FK "-> auth.users(id)"
        text razorpay_payment_id UK
        text razorpay_order_id
        text razorpay_subscription_id
        integer amount
        text currency "default INR"
        text status
        jsonb raw_event
        timestamptz created_at
    }

    RECOMMENDATION_CACHE {
        uuid id PK
        text cache_key UK
        jsonb payload
        timestamptz expires_at
        timestamptz created_at
    }
```

---

## 2. Table Specifications

### 2.1 `public.profiles`
Stores application metadata for each authenticated Supabase user (`id` references `auth.users(id) ON DELETE CASCADE`).
- **Key Columns:** `role` (`'user'` | `'admin'`), `tier` (`'free'` | `'pro'`), `razorpay_customer_id`, `razorpay_subscription_id`, `subscription_status` (`'inactive'` default), `current_period_end`.
- **RLS Policies:** Authenticated users can `SELECT` only their own row (`auth.uid() = id`).
- **Code Usage:** Actively queried by `middleware.ts`, `auth.ts`, `/account`, `/admin/layout.tsx`, `/api/try-on`, and `/api/admin/tags`.

### 2.2 `public.products`
Master garment catalogue table storing prices in **paise** (1 INR = 100 paise) to avoid floating-point rounding errors.
- **Generated Column (`search_vector`):** Stored weighted `tsvector` (`A`: `title`; `B`: `brand`, `category`, `subcategory`; `C`: `colors`, `tags`, `occasion`; `D`: `description`).
- **Indexes:** GIN indexes on `search_vector`, `title` (`gin_trgm_ops`), `tags`, `colors`, `sizes`; B-tree indexes on `category`, `subcategory`, `gender`, `price`, `is_available`, and `created_at desc`.
- **RLS Policies:** Public `SELECT` where `is_available = true`; `INSERT`, `UPDATE`, `DELETE` restricted to `public.is_admin(auth.uid())`.
- **Code Usage:** Queried by `/api/search`, `/api/stylist`, and `/product/[id]` with automatic fallback to `ALL_SAMPLE_PRODUCTS`.

### 2.3 `public.product_events`
Event telemetry table supporting `view`, `cart`, `wishlist`, `affiliate_click`, `try_on`, `purchase`, and `search_click`.
- **Indexes:** Composite indexes on `(product_id, created_at desc)`, `(user_id, created_at desc)`, and `event_type`.
- **RLS Policies:** Authenticated users can `INSERT` and `SELECT` their own rows (`auth.uid() = user_id`).
- **Code Usage Status:** **Not currently written to by `src/`** (user events are presently logged to browser `localStorage` via `user-tracker.ts`).

### 2.4 `public.try_on_jobs`
Tracks Virtual Try-On job submissions, queue priority, input/output image URLs, and errors.
- **Key Columns:** `status` (`queued` | `processing` | `done` | `failed`), `priority` (`1` for Pro, `10` for Free in `/api/try-on`), `input_image_url`, `result_image_url`, `error_message`.
- **Indexes:** `(status, priority asc, created_at asc)` for priority queue polling; `(user_id, created_at desc)` for user job history.
- **RLS Policies:** Authenticated users can `SELECT` and `INSERT` their own rows (`auth.uid() = user_id`).
- **Code Usage:** Actively inserted by `POST /api/try-on` for logged-in users; `result_image_url` remains `null` because no background VTON worker updates jobs yet.

### 2.5 `public.vton_usage`
Audit/quota ledger automatically populated by trigger `on_try_on_created` whenever a row is inserted into `try_on_jobs`.
- **RLS Policies:** Authenticated users can `SELECT` their own usage (`auth.uid() = user_id`).
- **Code Usage:** Actively queried by `POST /api/try-on` and `/account` to count daily usage against `VTON_LIMITS.FREE` (5) and `VTON_LIMITS.PRO` (100).

### 2.6 `public.orders` and `public.payments`
Schema tables designed for Razorpay order creation (`idempotency_key`, `razorpay_order_id`) and payment/subscription webhook auditing (`raw_event` JSONB).
- **RLS Policies:** Authenticated users can `SELECT` their own rows.
- **Code Usage Status:** **Not currently used in `src/`** (no Razorpay API routes exist).

### 2.7 `public.recommendation_cache`
Key-value JSONB cache table (`cache_key`, `payload`, `expires_at`) with RLS enabled and no public policies (service-role access only).
- **Code Usage Status:** **Not currently used in `src/`**.

---

## 3. Database Functions and Triggers

| Object Name | Type | Behaviour & Purpose |
| :--- | :--- | :--- |
| `public.is_admin(user_id uuid)` | `SECURITY DEFINER` SQL Function | Returns `true` if `profiles.role = 'admin'` for the given UUID; used in `products` RLS policies. |
| `public.handle_new_user()` | Trigger Function (`on_auth_user_created`) | Inserts or updates email/name/avatar in `public.profiles` after a new user registers in `auth.users`. |
| `public.log_vton_usage()` | Trigger Function (`on_try_on_created`) | Automatically inserts `(new.user_id, new.id)` into `vton_usage` after each `try_on_jobs` insert. |
| `public.set_updated_at()` | Trigger Function | Updates `updated_at = now()` before `UPDATE` on `products` and `profiles`. |
| `public.search_products(...)` | SQL RPC Function | Combines `ts_rank(search_vector, websearch_to_tsquery('simple', query_text))` + `0.2 * similarity(title, query_text)` plus `ILIKE` fallbacks and optional category/gender/subcategory/max_price filters. **Actively called by `GET /api/search`.** |
| `public.trending_products(limit_count)` | SQL RPC Function | Ranks products by 7-day weighted event counts (`purchase`: 6, `affiliate_click`: 4, `cart`: 3, `try_on`: 3, `wishlist`: 2, `view`/`search_click`: 1). **Defined in SQL; not yet called by `src/`.** |
| `public.similar_products(base_id, limit_count)` | SQL RPC Function | Content-based SQL scoring (+2 category, +2 subcategory, +1.5 colours overlap, +1.5 tags overlap, +1 occasion). **Defined in SQL; not yet called by `src/`.** |

---

## 4. Storage Configuration

- **Supabase Storage Bucket:** `try-on-images` is referenced in `src/app/api/try-on/route.ts` (line 134), storing uploaded user portraits under `{user.id}/{Date.now()}.{ext}` and generating 1-hour (`3600`s) signed URLs. *(Note: Bucket creation/policies are managed in Supabase dashboard/config outside `20260904_stitchfits_init.sql`.)*
- **Remote Image Domains (`next.config.ts`):** `images.unsplash.com`, `res.cloudinary.com`, and `*.supabase.co`.

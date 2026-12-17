# Technology Stack Verification

This document distinguishes rigorously between **(A) Verified Technologies Implemented in the Repository**, **(B) Partially Configured / Unused Dependencies**, and **(C) Proposed Future Additions** for the completion of the B.Tech project.

---

## 1. Verified Existing Stack (Inspected in `package.json` and `src/`)

| Layer | Technology | Version (`package.json`) | Verified Usage in Codebase |
| :--- | :--- | :--- | :--- |
| **Meta-Framework** | Next.js (App Router) | `^15.5.28` | Server Components, Client Components, Route Handlers (`src/app/api/*`), Server Actions (`src/server/actions/auth.ts`), Edge/Node Middleware (`src/middleware.ts`), Instrumentation (`src/instrumentation.ts`). |
| **UI Library** | React & React DOM | `^19.0.0` | Interactive client views, React 19 `use(params)` in dynamic routes (`/product/[id]`, `/looks/[id]`). |
| **Language** | TypeScript | `^5.7.3` | Strict mode enabled (`"strict": true` in `tsconfig.json`); typed domain models (`src/types/database.ts`, `src/types/index.ts`). |
| **Styling** | Tailwind CSS + PostCSS | `^4.0.9` / `^8.5.3` | Tailwind v4 `@import "tailwindcss";` and `@theme` tokens in `src/app/globals.css`, `@tailwindcss/postcss` in `postcss.config.mjs`. |
| **Class Utilities** | `clsx`, `tailwind-merge`, `class-variance-authority` | `^2.1.1`, `^3.0.2`, `^0.7.1` | `cn()` utility in `src/lib/utils.ts`. |
| **Icons** | `lucide-react` | `^0.475.0` | UI iconography across navbar, cards, modals, admin, stylist, and try-on panels. |
| **Backend-as-a-Service & DB** | Supabase (`@supabase/supabase-js`, `@supabase/ssr`) | `^2.49.1`, `^0.5.2` | PostgreSQL client, SSR cookie auth (`src/lib/supabase/server.ts`), browser client (`client.ts`), service-role client (`admin.ts`), and `try-on-images` Storage bucket (`src/app/api/try-on/route.ts`). |
| **Database Engine** | PostgreSQL (Supabase) | Managed Postgres | 8 tables, `pg_trgm` & `pgcrypto` extensions, GIN full-text `tsvector` search, triggers, RLS policies, and SQL RPC functions (`supabase/migrations/20260904_stitchfits_init.sql`). |
| **LLM Inference** | Groq SDK (`groq-sdk`) | `^0.15.0` | Calls `llama-3.3-70b-versatile` (configured via `NEXT_PUBLIC_GROQ_MODEL`) across `/api/stylist`, `/api/assistant`, `/api/ai-search`, and `/api/admin/tags`. |
| **Schema Validation** | Zod | `^3.24.2` | Validates environment variables (`env.ts`), stylist quiz & LLM JSON output (`stylist.ts`), search query params, try-on payloads, assistant messages, auth forms, and admin tag payloads. |
| **State Management** | Zustand | `^5.0.3` | Persisted client cart store (`src/hooks/use-cart.ts`, `stitchfits_cart_v1`), though `/cart` currently displays an affiliate redirection notice rather than an active checkout UI. |
| **Rate Limiting** | `@upstash/ratelimit` & `@upstash/redis` | `^2.2.0`, `^1.39.0` | Sliding-window limiter (15 requests / 60s per IP) in `src/lib/rate-limit.ts`. Runs in development bypass mode when Upstash env vars are empty; fails closed (HTTP 503) in production. |

---

## 2. Installed or Configured Items Requiring Clarification

| Item | Current Repository State | Gap / Observation |
| :--- | :--- | :--- |
| **Razorpay (`razorpay` `^2.9.5`)** | Listed in `package.json`; `RAZORPAY_*` keys are in `.env.example` and `.env.local` (set to placeholder tokens); `orders` & `payments` tables exist in SQL migration; `/api/razorpay/webhook` is bypassed in `middleware.ts`. | **No API routes or UI components exist** for creating Razorpay orders, subscriptions, or verifying webhooks. |
| **Cloudinary** | `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET` are present in `.env.example`, `.env.local`, and `env.ts`; `res.cloudinary.com` is in `next.config.ts`. | **Not invoked anywhere in `src/`**. Try-on uploads currently go to **Supabase Storage** (`try-on-images` bucket) instead of Cloudinary. |
| **Vercel Deployment** | Next.js 15 App Router architecture is Vercel-compatible (`next.config.ts`, `instrumentation.ts`, `robots.ts`, `sitemap.ts`). | No `vercel.json` or CI/CD deployment workflow file exists in the repository; deployment status cannot be verified from code alone. |
| **Zustand Cart & `CartDrawer`** | `src/hooks/use-cart.ts` and `src/components/cart/CartDrawer.tsx` exist. | Neither `Navbar.tsx` nor `ProductDetailPage` mounts `CartDrawer` or calls `addItem`; `/cart` explains the affiliate partner model instead of direct checkout. |
| **Vitest & ESLint** | `vitest.config.ts`, 7 test files in `tests/`, and `eslint.config.mjs` exist in the repository. | Neither `vitest` nor `eslint` is installed in `package.json` (`node_modules` lacks them; `npm run lint` fails with missing ESLint). |

---

## 3. Environment Configuration Audit (Keys Only — No Secrets Exposed)

Inspected from `.env.example`, `src/lib/validations/env.ts`, and key-presence check on `.env.local`:

| Variable Name | Purpose | `.env.local` Status |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL & OAuth callback base | Configured |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Configured |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public anonymous key | Configured |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only elevated DB key (`admin.ts`) | Configured |
| `NEXT_PUBLIC_GROQ_MODEL` | LLM identifier (`llama-3.3-70b-versatile`) | Configured |
| `GROQ_API_KEY` | Server-only Groq API credential | Configured |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Cloudinary cloud identifier (unused in `src/`) | Configured |
| `CLOUDINARY_API_KEY` | Cloudinary API key (unused in `src/`) | Configured |
| `CLOUDINARY_API_SECRET` | Cloudinary secret (unused in `src/`) | Configured |
| `CLOUDINARY_UPLOAD_PRESET` | Cloudinary preset (unused in `src/`) | Configured |
| `RAZORPAY_KEY_ID` | Razorpay checkout key (unused in `src/`) | Placeholder |
| `RAZORPAY_KEY_SECRET` | Razorpay API secret (unused in `src/`) | Placeholder |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay webhook HMAC secret (unused in `src/`) | Placeholder |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint for rate limiting | Empty (dev bypass) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token | Empty (dev bypass) |

---

## 4. Proposed Technology Additions (Not Currently Implemented)

The following technologies are **proposed** for the full target architecture and are **not installed or implemented** in the current codebase:

1. **LangGraph (`@langchain/langgraph` or Python LangGraph Service):** Proposed for stateful, multi-step AI Fashion Agent orchestration (intent routing → catalogue retrieval tool → compatibility verification → conversational memory → try-on trigger).
2. **Virtual Try-On Inference Model / External VTON API:** Proposed integration with a diffusion-based garment transfer model (e.g., IDM-VTON, CatVTON, or OOTDiffusion via Replicate, Fal.ai, or a dedicated GPU microservice) to process `try_on_jobs` asynchronously.
3. **Image Processing Pipeline:** Proposed server/worker preprocessing stage for human pose estimation, garment segmentation/masking, resolution normalization, and output post-processing (e.g., `sharp`, MediaPipe/OpenPose, or Python Pillow/OpenCV).
4. **Asynchronous Inference Worker / Queue Consumer:** Proposed background job processor (e.g., Supabase Edge Functions + webhooks, Upstash QStash, or BullMQ/Celery worker) polling or subscribed to `try_on_jobs` so the frontend can poll `/api/try-on/[jobId]` for real completion status.

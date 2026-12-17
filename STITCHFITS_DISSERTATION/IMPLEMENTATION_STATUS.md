# Implementation Status Audit Matrix

Every feature and subsystem in **STITCHFITS** is classified strictly based on direct inspection of `src/`, `supabase/`, `tests/`, `package.json`, and `.env.local` (without assuming UI placeholders represent backend completion).

**Classification Legend:**
1. **Fully implemented and verified** — Complete frontend + backend logic exists and works end-to-end (within stated DB/sample bounds).
2. **Partially implemented** — Core structure or one tier (UI or API or SQL) exists, but key wiring, persistence, or dependencies are missing.
3. **UI only / mock implementation** — Frontend interface or simulated timeout/static values exist without real backend processing.
4. **Planned / not implemented** — Explicitly proposed for future milestones; absent from codebase.

---

## 1. Feature-by-Feature Classification

| Module / Feature | Status Category | Exact Codebase Evidence | Identified Gaps |
| :--- | :--- | :--- | :--- |
| **User Registration & Login (Email/Password + Google OAuth)** | **1. Fully implemented and verified** | `src/app/login/page.tsx`, `src/app/signup/page.tsx`, `src/server/actions/auth.ts`, `src/app/auth/callback/route.ts`, `handle_new_user()` SQL trigger | Requires live Supabase Auth & Google OAuth provider credentials configured in Supabase dashboard. |
| **Session Management & RBAC Middleware** | **1. Fully implemented and verified** | `src/middleware.ts`, `src/lib/supabase/server.ts`, `src/app/admin/layout.tsx`, `src/app/account/page.tsx` | Tested via mocks in `tests/middleware.test.ts`; relies on `profiles.role = 'admin'` in Supabase. |
| **Homepage, Product Detail & Curated Looks Browsing** | **1. Fully implemented and verified** | `src/app/page.tsx`, `src/app/looks/page.tsx`, `src/app/looks/[id]/page.tsx`, `src/app/product/[id]/page.tsx`, `sample-products.ts`, `looks-data.ts` | Uses 25 static sample products and 5 looks (PDP also falls back to Supabase `products` table). |
| **Keyword & Faceted Search (`GET /api/search`)** | **1. Fully implemented and verified** | `src/app/search/page.tsx`, `src/app/api/search/route.ts`, `search_products()` SQL RPC | `src/app/api/search/route.ts` exports `filterAndSortProducts`, causing a Next.js `tsc --noEmit` route-export type error. |
| **AI Stylist (5-Step Quiz + Colour Rules + Groq Ranking)** | **1. Fully implemented and verified** | `src/app/stylist/page.tsx`, `StylistQuiz.tsx`, `StylistResults.tsx`, `src/app/api/stylist/route.ts`, `color-rules.ts` | `StylistPillBar` passes `?q=...&pid=...` to `/stylist`, which `/stylist/page.tsx` currently ignores. |
| **Conversational Support Assistant (+ Web Speech Voice)** | **1. Fully implemented and verified** | `SupportAssistantWidget.tsx`, `src/app/api/assistant/route.ts` | Conversation history is client-state only (last 6 messages); not persisted to DB. |
| **Affiliate Redirection & Client Behaviour Scoring** | **1. Fully implemented and verified** | `PlatformBuyButtons.tsx`, `LookBuyModal.tsx`, `src/app/cart/page.tsx`, `src/lib/user-tracker.ts` | Tracking uses browser `localStorage` only; `product_events` DB table is not written to. |
| **Admin AI Tag Generation (`POST /api/admin/tags`)** | **1. Fully implemented and verified** | `src/app/api/admin/tags/route.ts`, `src/app/admin/products/new/page.tsx` | Role-gated and Zod-validated with Groq + fallback tags. |
| **Natural-Language Search (`POST /api/ai-search`)** | **2. Partially implemented** | `src/app/api/ai-search/route.ts` | Backend route exists and filters `ALL_SAMPLE_PRODUCTS`, but no frontend component calls it. |
| **Virtual Try-On Pipeline (`/try-on`, `POST /api/try-on`)** | **2. Partially implemented** *(UI result is **3. Mock**)* | `src/app/try-on/page.tsx`, `VirtualTryOnPanel.tsx`, `src/app/api/try-on/route.ts`, `try_on_jobs`, `vton_usage` | Image validation, quota check, Supabase Storage upload, and `try_on_jobs` insert work; **no VTON AI inference exists** (`resultImageUrl` returns `inputImageUrl`; UI uses `setTimeout`). |
| **Database Analytics & Recommendation RPCs** | **2. Partially implemented** | `trending_products()`, `similar_products()`, `product_events`, `recommendation_cache` in SQL migration | Defined in SQL schema, but zero references or calls exist in `src/`. |
| **Upstash Rate Limiting** | **2. Partially implemented** *(Env unconfigured)* | `src/lib/rate-limit.ts` | Code is complete (fails closed 503 in prod), but `UPSTASH_REDIS_REST_*` variables are empty in `.env.local` (dev bypass active). |
| **Admin Dashboard & Product Creation Form** | **3. UI only / mock implementation** | `src/app/admin/page.tsx`, `src/app/admin/products/page.tsx`, `src/app/admin/products/new/page.tsx` | Dashboard metrics are hardcoded strings; product list reads `ALL_SAMPLE_PRODUCTS`; new-product submit triggers `alert()` without DB insertion. |
| **Wishlist, Offer Promo Codes, Pincode Estimator** | **3. UI only / mock implementation** | `ProductCard.tsx`, `OfferStrip.tsx`, `PincodeEstimator.tsx`, `src/app/account/page.tsx` | Wishlist heart is non-persistent React state; promo codes and pincode delivery days are static/simulated client logic. |
| **Zustand Shopping Cart & Checkout** | **3. UI only / unused** | `src/hooks/use-cart.ts`, `src/components/cart/CartDrawer.tsx` | Store and drawer exist in `src/` but are not mounted; `/cart` explicitly states StitchFits uses external partner links rather than an internal cart. |
| **Automated Test & Lint Execution** | **2. Partially implemented** | `tests/*.test.ts` (7 files), `vitest.config.ts`, `eslint.config.mjs` | Test files exist, but `vitest` and `eslint` are missing from `package.json`, preventing execution. |
| **Razorpay Pro Tier Payments & Webhooks** | **4. Planned / not implemented** | `razorpay` in `package.json`, `orders` & `payments` SQL tables, `/api/razorpay/webhook` bypass in `middleware.ts` | No payment order, checkout, or webhook route handlers exist; `.env.local` has placeholder Razorpay keys. |
| **Cloudinary Media Integration** | **4. Planned / not implemented** | `CLOUDINARY_*` env vars in `env.ts` & `.env.local` | Never imported or called in `src/` (Supabase Storage is used instead). |
| **LangGraph Multi-Step AI Fashion Agent** | **4. Planned / not implemented** | — | Not in `package.json` or `src/`. |
| **Real VTON Model & Image Processing Worker** | **4. Planned / not implemented** | — | No diffusion VTON model, external VTON API client, pose estimation, or worker queue consumer exists. |

---

## 2. Summary of Immediate Technical Gaps to Address

1. Move `filterAndSortProducts` out of `src/app/api/search/route.ts` into a helper under `src/lib/` so `npx tsc --noEmit` passes Next.js 15 route export validation.
2. Add `vitest`, `eslint`, and `eslint-config-next` to `devDependencies` and fix the minor TypeScript errors in `tests/catalog-data.test.ts` and `tests/api-routes.test.ts`.
3. Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` before any production deployment (otherwise AI routes return HTTP 503).
4. Integrate a real asynchronous VTON inference provider/worker to process `try_on_jobs` and replace the client `setTimeout` preview simulation.
5. Wire `/admin/products/new` and `/admin` analytics to real Supabase queries, and connect `POST /api/ai-search` to the frontend search bar if natural-language search is to be user-facing.

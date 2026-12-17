# Module Description

This section details the six core functional modules of **STITCHFITS** alongside supporting administrative and commerce modules, strictly distinguishing verified implementation from partial or planned capabilities.

---

## Module 1: User Authentication and Profile Management

### Purpose
Provide secure user onboarding, session persistence, role-based authorization, and membership tier tracking.

### Implemented Files
- `src/app/login/page.tsx` — Two-step email → password login UI and Google OAuth trigger.
- `src/app/signup/page.tsx` — Three-step email → full name → password registration UI and Google OAuth trigger.
- `src/server/actions/auth.ts` — Server Actions: `loginWithEmailPassword`, `signUpWithEmailPassword`, `loginWithGoogle`, `logout`.
- `src/app/auth/callback/route.ts` — OAuth PKCE code exchange (`exchangeCodeForSession`) with open-redirect protection via `getSafeRedirectUrl`.
- `src/middleware.ts` — Refreshes Supabase SSR cookies; guards `/account`, `/try-on`, `/admin`, and `/api/admin`.
- `src/app/account/page.tsx` — Displays member name, email, membership tier (`free`/`pro`), daily Virtual Try-On credit usage (`vton_usage` count), admin link (when `role === 'admin'`), and sign-out action.
- `supabase/migrations/20260904_stitchfits_init.sql` — `profiles` table and `handle_new_user()` trigger on `auth.users`.

### Technical Notes & Gaps
- **Verified:** Registration, login, Google OAuth redirect, SSR session refresh, protected routes, and admin gating are implemented.
- **Gap:** User style preferences (favourite sizes, colours, or saved wishlists) are **not** persisted in `profiles`; `ProductCard` wishlist heart state is purely local React state (`useState(false)`), and `/account#wishlist` currently renders static shortcut buttons rather than saved items.

---

## Module 2: Fashion Discovery and Catalogue Browsing

### Purpose
Enable men and women to browse curated fashion collections, filter by category/occasion/gender/price, inspect complete outfit ensembles, and view garment specifications.

### Implemented Files
- `src/app/page.tsx` — Homepage composed of `HeroSection` (3-slide interactive carousel), `ValuePropStrip` (steps 01–04), `TrendingGrid` (category tab filter over sample products), `SAMPLE_RECOMMENDED_PRODUCTS` grid, `ShopTheLookSection` (5 curated ensembles), and Stylist CTA banner.
- `src/app/search/page.tsx` & `src/app/api/search/route.ts` — Search interface and REST API supporting `q`, `category`, `gender` (`Women`, `Men`, `Unisex`), `occasion`, `maxPrice`, `sort`, and `limit`. Queries Supabase (`search_products` RPC or `products` table) and falls back to `ALL_SAMPLE_PRODUCTS`.
- `src/app/looks/page.tsx` & `src/app/looks/[id]/page.tsx` — Curated outfit archive and detailed look breakdown (editorial notes, styling tips, coordinated pieces list, bundle total price, and inline Try Now studio).
- `src/app/product/[id]/page.tsx` — Product Detail Page (PDP) with thumbnail gallery, INR formatting (`formatPrice`), MRP discount calculation, `OfferStrip`, size selector, `SizeGuideModal`, `PlatformBuyButtons`, `PincodeEstimator`, `StylistPillBar`, and `ProductAccordion`.
- `src/lib/data/sample-products.ts` & `src/lib/data/looks-data.ts` — 25 curated sample products (16 Women, 6 Men, 3 Unisex) and 5 curated multi-piece outfits.

### Technical Notes & Gaps
- **Verified:** Full browsing flow across homepage, search, men's/women's filters, product details, and lookbooks works end-to-end with sample data and optional PostgreSQL backing.
- **Partial / Static Elements:** `OfferStrip` promo codes (`FIRST10`, `STYLE15`, `FLEXI20`) and `PincodeEstimator` delivery timelines are client-side UI simulations; `/search` does not yet invoke `/api/ai-search`.

---

## Module 3: AI Fashion Agent & Conversational Services

### Purpose
Interpret natural-language user intent, provide conversational styling/support assistance, generate ranked outfit recommendations, and assist administrators with taxonomy tagging.

### Implemented Files
- `src/app/api/stylist/route.ts` — Hybrid AI Stylist endpoint (Zod validation → deterministic filter → colour-harmony pairing → Groq `llama-3.3-70b-versatile` JSON ranking → candidate verification).
- `src/components/assistant/SupportAssistantWidget.tsx` & `src/app/api/assistant/route.ts` — Floating support chat widget with quick-suggestion chips, Web Speech API voice input/output (`en-IN`), last-6-message context window, prompt-injection hardening in the system prompt, and Groq inference + keyword fallback.
- `src/app/api/ai-search/route.ts` — Natural-language query parser extracting structured JSON search filters via Groq (or regex fallback) and filtering `ALL_SAMPLE_PRODUCTS`.
- `src/app/api/admin/tags/route.ts` — Admin-only endpoint generating 5–8 lowercase comma-separated fashion tags via Groq.

### Technical Notes & Gaps
- **Verified:** All four Groq endpoints are implemented with Zod validation, `AbortController` timeouts, rate limiting, and deterministic fallbacks.
- **Gap:** There is **no unified tool-calling AI Fashion Agent** (no LangGraph state graph, no database-persisted conversation memory, no agent-triggered Virtual Try-On tool call, and `/api/ai-search` is not wired into `Navbar.tsx` or `/search`). Also, `StylistPillBar` links to `/stylist?q=...&pid=...`, whereas `/stylist/page.tsx` renders the 5-question quiz without reading `q` or `pid` query parameters.

---

## Module 4: Virtual Try-On (VTON)

### Purpose
Allow users to upload a full-body portrait photo and visualize selected garments or curated outfits prior to purchasing.

### Implemented Files
- `src/app/try-on/page.tsx` — Protected studio page allowing selection among the 5 curated looks and mounting `VirtualTryOnPanel`.
- `src/components/try-on/VirtualTryOnPanel.tsx` — Client drag/file upload (`FileReader` base64), simulated `queued` → `processing` → `done` transitions (`setTimeout`), and limit-reached alert state.
- `src/app/api/try-on/route.ts` — Server validation (JPG/PNG/WEBP, ≤ 10 MB, HTTPS URL check), daily quota check against `vton_usage` (5 Free / 100 Pro), Supabase Storage upload (`try-on-images`), signed URL creation, and `try_on_jobs` insertion.

### Technical Notes & Gaps
- **Critical Audit Finding:** **No actual Virtual Try-On AI model or image synthesis worker exists.** `POST /api/try-on` inserts a `queued` row into `try_on_jobs` for authenticated users but immediately returns `resultImageUrl: inputImageUrl`, and `VirtualTryOnPanel.tsx` waits 2.5 seconds before displaying the user's unchanged input photograph.

---

## Module 5: Recommendation System

### Purpose
Deliver personalized single-item and multi-piece outfit recommendations aligned with user constraints, colour compatibility, and browsing behaviour.

### Implemented Files
- `src/lib/stylist/color-rules.ts` — `COLOR_HARMONY_MAP`, `areColorsHarmonious()`, `categorizeProduct()`, and `generateCandidateCombinations()`.
- `src/app/api/stylist/route.ts` — Combines DB/sample budget-gender-occasion filtering, `color-rules.ts` grouping, and Groq semantic ranking.
- `src/lib/user-tracker.ts` — Client-side `localStorage` tracking of search queries, product views, selections, category/tag dwell time (`recordTimeSpent`), and heuristic scoring functions `getPersonalizedRecommendations()` and `getPersonalizedLooks()`.
- `supabase/migrations/20260904_stitchfits_init.sql` — Defines `trending_products()` and `similar_products()` SQL RPC functions and `recommendation_cache` table.

### Technical Notes & Gaps
- **Verified:** Deterministic colour rules, Groq candidate re-ranking, and `localStorage` heuristic personalization are active.
- **Gap:** No trained machine learning model (e.g., collaborative filtering, matrix factorization, or embedding similarity) exists. Additionally, `trending_products()`, `similar_products()`, `recommendation_cache`, and `product_events` in PostgreSQL are not called by the application code.

---

## Module 6: Product Discovery, Affiliate Redirection, and Admin Console

### Purpose
Present verified product pricing, partner availability, outbound affiliate links, and an administrative interface for catalogue management.

### Implemented Files
- `src/components/product/PlatformBuyButtons.tsx` & `src/components/looks/LookBuyModal.tsx` — Multi-platform affiliate buttons (Ajio, Myntra, Amazon, Flipkart) using `rel="noopener noreferrer sponsored"` and `recordAffiliateClick()`.
- `src/app/cart/page.tsx` — Explains StitchFits' affiliate discovery model rather than direct checkout.
- `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/products/page.tsx`, `src/app/admin/products/new/page.tsx` — Admin sidebar, metrics overview, product table, and new-product form with AI tag generation.

### Technical Notes & Gaps
- **Not a Direct-Checkout Store:** While `orders`, `payments`, `razorpay` dependency, and `use-cart.ts` exist, StitchFits does **not** process direct product checkouts; purchases occur externally on partner platforms.
- **Admin Dashboard & Form Gaps:** `/admin/page.tsx` displays hardcoded sample analytics (`"4,820"` views, `"842"` clicks, `"1,290"` try-on sessions) and reads `ALL_SAMPLE_PRODUCTS`; `/admin/products/new/page.tsx` calls `alert()` on submit without inserting into Supabase `products`.

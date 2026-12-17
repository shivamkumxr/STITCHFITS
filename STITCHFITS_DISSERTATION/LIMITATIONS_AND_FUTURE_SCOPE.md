# Limitations and Future Scope

## 1. Current Technical Limitations

Based on a complete inspection of the STITCHFITS repository, the platform currently exhibits the following verified limitations:

1. **Stubbed Virtual Try-On Inference:**
   - `POST /api/try-on` validates uploads, enforces daily quotas, persists images to Supabase Storage, and queues rows in `try_on_jobs`, but **no deep-learning VTON worker or external garment-transfer API** processes those jobs. Both the API and `VirtualTryOnPanel.tsx` return and display the user's unchanged input photograph after a 2.5-second client `setTimeout`.
2. **Sample-Data Dependency Across Storefront & Admin:**
   - The homepage (`TrendingGrid`, `SAMPLE_RECOMMENDED_PRODUCTS`, `ShopTheLookSection`), `/looks`, `/looks/[id]`, `/api/ai-search`, and `/admin` pages read hardcoded arrays (`ALL_SAMPLE_PRODUCTS`, `ALL_CURATED_LOOKS` — 25 products and 5 looks) rather than live PostgreSQL tables.
   - `/admin/products/new/page.tsx` does not write new products to Supabase; submitting the form triggers a browser `alert()` and redirects.
   - `/admin/page.tsx` renders static placeholder analytics (`4,820` views, `842` clicks, `1,290` try-on sessions).
3. **Disconnected AI Search & Stylist Deep-Links:**
   - `POST /api/ai-search` is implemented on the backend (filtering sample products only) but is not invoked by `Navbar.tsx` or `/search/page.tsx`.
   - `StylistPillBar` on `/product/[id]` links to `/stylist?q=...&pid=...`, and `StylistResults` links to `/try-on?productId=...`, yet neither `/stylist/page.tsx` nor `/try-on/page.tsx` reads those query parameters.
4. **No Persistent Multi-Step Agentic Workflow:**
   - Conversational state in `SupportAssistantWidget.tsx` resides solely in React component memory (last 6 messages sent per request) and is lost on page reload. No LangGraph state machine, tool-calling loop, or cross-module agent memory exists.
5. **Ephemeral Client-Side Personalization & Wishlist:**
   - `user-tracker.ts` stores views, search queries, engagement dwell time, and affiliate clicks in browser `localStorage`, meaning personalization does not sync across devices or populate the PostgreSQL `product_events` table.
   - The wishlist heart toggle in `ProductCard.tsx` is component-local state and resets on navigation.
6. **Unimplemented Payment & Subscription Endpoints:**
   - While `razorpay` is in `package.json` and `orders`/`payments` tables exist in SQL, no API routes exist to upgrade users from `free` to `pro` tier or handle `/api/razorpay/webhook`.
7. **Unused Media & Cart Artifacts:**
   - Cloudinary credentials exist in `.env.example` and `env.ts` without being used in `src/`. Similarly, `use-cart.ts` and `CartDrawer.tsx` exist in the repo without being mounted in the active UI.
8. **Build & Test Tooling Gaps:**
   - `npx tsc --noEmit` fails due to `filterAndSortProducts` being exported from `src/app/api/search/route.ts` and missing `vitest` devDependencies; `npm run lint` fails because `eslint` is not installed in `package.json`.

---

## 2. Future Scope

To evolve STITCHFITS from a verified web prototype into a production-grade AI fashion platform for final dissertation completion and future deployment:

1. **Real Asynchronous Virtual Try-On Inference:**
   - Integrate a diffusion-based VTON model (e.g., IDM-VTON or CatVTON via API or GPU worker) consuming `try_on_jobs` ordered by `(priority ASC, created_at ASC)`.
   - Add human pose estimation, garment segmentation/masking, `GET /api/try-on/[jobId]` status polling (or Supabase Realtime updates), and side-by-side comparison controls.
2. **LangGraph Multi-Step AI Fashion Agent:**
   - Replace isolated single-turn prompts with a stateful LangGraph agent capable of orchestrating catalogue retrieval (`search_products`), deterministic outfit assembly (`color-rules.ts`), budget refinement, and Virtual Try-On execution within one persistent conversation thread.
3. **Database-Backed Catalogue, Analytics, and Admin CRUD:**
   - Seed `public.products` in Supabase PostgreSQL, connect `/admin/products/new` and edit/soft-delete actions to authenticated admin API routes, and stream user interactions into `public.product_events` to power `trending_products()`, `similar_products()`, and real admin analytics.
4. **Semantic Vector Search (`pgvector`) & Hybrid Recommendations:**
   - Generate dense multimodal embeddings (CLIP / text embeddings) for garments to support semantic and visual similarity search alongside PostgreSQL `tsvector` + `pg_trgm`.
5. **Natural-Language Search UI Integration:**
   - Connect the navbar and `/search` input bar to `POST /api/ai-search` (or a unified Supabase-backed NL query route) so conversational queries automatically populate category, gender, colour, occasion, and INR budget filters.
6. **Pro Subscription & Automated CI/CD Verification:**
   - Implement Razorpay Checkout and HMAC-SHA256 webhook verification (`/api/razorpay/webhook`) for `free` → `pro` tier upgrades.
   - Install `vitest`, `eslint`, and Playwright in `devDependencies`, resolve the `route.ts` export issue, and configure GitHub Actions CI + Vercel deployment checks.

---

## 3. Conclusion

STITCHFITS establishes a clean, security-conscious full-stack architecture for AI-assisted fashion discovery and affiliate commerce. Its hybrid AI Stylist demonstrates how deterministic domain constraints (budget filters, colour-harmony rules, and candidate-ID verification) can safely anchor LLM recommendations without catalogue hallucination. While Virtual Try-On image synthesis, LangGraph multi-step orchestration, persistent admin CRUD, and Razorpay billing remain to be completed, the database schema, authentication/RBAC layer, rate limiting, and modular Next.js foundation are in place to support those extensions systematically.

# STITCHFITS — Known Issues, Environment Blockers & Open Limitations

This register records every unverified external dependency, live configuration blocker, and non-blocking technical debt item directly observed during the **2026-12-17** final audit of `c:\Users\kumar\Stitchfits`.

---

## 1. Critical Live-Configuration Blockers (External Credentials / Infrastructure)

### KI-01: Remote Supabase Migrations & Seed Data Not Yet Applied (`PGRST205`)
- **Severity:** High *(blocks live persistent database reads/writes & authenticated E2E database testing)*
- **Observed Evidence:** Live REST queries via both `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` against `ncndbdtsrdsimgkyvwbb.supabase.co` return PostgreSQL/PostgREST error `PGRST205` (`"Could not find the table 'public.<table>' in the schema cache"`) across all 15 tables (`profiles`, `products`, `product_events`, `try_on_jobs`, `vton_usage`, `wishlists`, `user_preferences`, `stylist_sessions`, `stylist_messages`, `curated_looks`, `ai_usage_logs`, `audit_logs`, `recommendation_cache`, `orders`, `payments`) and `rpc/search_products` (`ok: false`). `.env.local` contains REST URL, Anon Key, and Service Role Key, without a direct Postgres connection string (`SUPABASE_DB_URL`) or database password for remote CLI DDL execution.
- **Runtime Impact:** While SQL migrations (`supabase/migrations/20260904_stitchfits_init.sql`, `supabase/migrations/20261218_stitchfits_full_schema.sql`) and seed SQL (`supabase/seed.sql`) are complete on disk, the running app currently triggers DB error fallback on catalog/look reads (`ALL_SAMPLE_PRODUCTS`, `ALL_CURATED_LOOKS`), and user-specific tables (`wishlists`, `stylist_sessions`, `product_events`, `audit_logs`, `ai_usage_logs`, `profiles`) cannot persist remotely until migrations are executed.
- **Resolution:** Execute `20260904_stitchfits_init.sql`, `20261218_stitchfits_full_schema.sql`, and optionally `seed.sql` in the Supabase SQL Editor (or via `supabase db push` with DB credentials), then promote an admin user via `UPDATE public.profiles SET role = 'admin' WHERE email = '<email>';`.

### KI-02: Virtual Try-On Inference Credentials Missing (`VTON_API_URL`, `VTON_API_KEY`)
- **Severity:** High *(blocks real AI garment-transfer image generation)*
- **Observed Evidence:** Neither `VTON_API_URL` nor `VTON_API_KEY` is configured in `.env.local`. `POST /api/try-on` truthfully rejects unauthenticated calls with `401` and authenticated calls with HTTP `503` (`providerConfigured: false`) instead of echoing the uploaded user photo as a simulated success.
- **Resolution:** Deploy an IDM-VTON / CatVTON or hosted GPU inference worker matching `src/lib/vton/provider.ts` (`submitVtonJob` / `pollVtonJobStatus`) and configure `VTON_PROVIDER`, `VTON_API_URL`, and `VTON_API_KEY` in `.env.local`.

### KI-03: Configured Groq Model `llama-3.3-70b-versatile` Inaccessible on Current API Key
- **Severity:** Medium *(mitigated automatically by fallback chain)*
- **Observed Evidence:** `.env.local` sets `NEXT_PUBLIC_GROQ_MODEL=llama-3.3-70b-versatile`, which returns HTTP `404 model_not_found` for the configured `GROQ_API_KEY`. Live `groq.models.list()` shows 11 accessible models including `openai/gpt-oss-120b` and `openai/gpt-oss-20b`.
- **Mitigation Applied:** `src/lib/ai/groq-client.ts` (`createGroqCompletionWithFallback`, `getCandidateGroqModels`) automatically falls back to `openai/gpt-oss-120b` and `openai/gpt-oss-20b` across `/api/agent`, `/api/stylist`, `/api/assistant`, `/api/ai-search`, and `/api/admin/tags`. Live HTTP tests verified Groq success via fallback on all tested endpoints. Update `NEXT_PUBLIC_GROQ_MODEL=openai/gpt-oss-120b` in `.env.local` to eliminate the wasted 404 probe hop per cold request.

---

## 2. Unverified Authenticated & Admin Browser Flows (Blocked by KI-01)

### KI-04: Authenticated Browser Sessions (`/account`, `/reset-password`, `/admin`, `/admin/products`, `/admin/users`)
- **Severity:** Medium *(auth/RBAC enforced, interactive authenticated UI unexercised against remote DB)*
- **Observed Evidence:** Unauthenticated browser visits to `/account`, `/try-on`, and `/admin` cleanly redirect to `/login?next=...`, and unauthenticated calls to `/api/wishlist`, `/api/media/signature`, `/api/try-on`, `/api/admin/products`, `/api/admin/analytics`, and `/api/admin/tags` all return HTTP `401`. However, end-to-end signed-in browser sessions (signup trigger creating `public.profiles`, password reset token callback, wishlist persistence, admin product creation, and admin analytics charts) could not be completed in browser without `profiles` and other Supabase tables existing on the remote instance (KI-01).

---

## 3. Architectural Scope & Non-Blocking Code Notes

### KI-05: Recommendation Engine Is Deterministic Rule + Preference Scoring (Not ML / pgvector)
- **Severity:** Informational
- **Observed Evidence:** `src/lib/recommendations/engine.ts` and `src/lib/stylist/color-rules.ts` use deterministic rule-based scoring over gender, INR budget, occasion tags, sizes, recent engagement events (`product_events`), and color harmony tables. Embeddings and `pgvector` semantic similarity search are **Not implemented**.

### KI-06: Payment Gateway (`orders`, `payments`, `RAZORPAY_*`) Not Active
- **Severity:** Informational *(matches affiliate-first scope)*
- **Observed Evidence:** `.env.local` contains placeholder `RAZORPAY_*` keys and there are no Razorpay checkout or webhook routes. StitchFits operates strictly on outbound partner affiliate links (`rel="sponsored noopener noreferrer"`).

### KI-07: Non-Blocking ESLint & Next.js Build Warnings
- **Severity:** Low
- **Observed Evidence:** `npm run lint` and `npm run build` pass with `0` errors, while reporting minor pre-existing warnings:
  - Unused imports/vars in `src/app/cart/page.tsx` (`CheckCircle`), `src/app/looks/page.tsx` (`matchPercentage`, `matchReason`), `src/app/looks/[id]/page.tsx` (`ArrowLeft`, `Product`, `matchPercentage`, `matchReason`), `src/app/product/[id]/page.tsx` (`recordTimeSpent`), `src/lib/user-tracker.ts` (`topTags`).
  - `react-hooks/set-state-in-effect` warnings in `src/app/looks/page.tsx`, `src/app/looks/[id]/page.tsx`, `src/app/search/page.tsx`, and `src/hooks/use-cart.ts`.
  - Next.js `15.5.28` deprecation notice on `next lint` recommending future migration to `@next/codemod next-lint-to-eslint-cli`.

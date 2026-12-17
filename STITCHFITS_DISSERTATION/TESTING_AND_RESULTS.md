# Testing Strategy, Verification Audit, and Results

## 1. Existing Test Suite Inventory

The repository includes a **Vitest** unit and route-handler test suite configured via `vitest.config.ts` (Node test environment, `@` path alias mapped to `./src`) spanning 7 files under `tests/`:

| Test File | Scope & Test Cases Verified by Inspection | Mocking / Dependencies |
| :--- | :--- | :--- |
| `tests/api-routes.test.ts` | Tests `GET /api/search` (gender + Unisex inclusion, invalid `maxPrice` 400 rejection, RPC filtering + `price_asc` sorting), `POST /api/try-on` (SVG rejection, fail-closed 503 rate limit, authenticated job insertion with non-UUID sample ID → `null`), `POST /api/admin/tags` (401 unauthenticated, 403 non-admin), and Zod validation on `/api/stylist`, `/api/assistant`, `/api/ai-search`. | Mocks `@/lib/supabase/server` and `@/lib/rate-limit`. |
| `tests/catalog-data.test.ts` | Verifies unique product IDs in `ALL_SAMPLE_PRODUCTS`, ≥ 5 Men's products, valid `CATEGORIES` values, consistency between `ALL_CURATED_LOOKS` items and canonical sample products, and `https` affiliate link validity. | Pure data hygiene checks. |
| `tests/color-rules.test.ts` | Tests `areColorsHarmonious()`, `categorizeProduct()` across 5 piece roles, and `generateCandidateCombinations()` ceiling (1–30 candidates for Men's + Unisex pool). | Pure unit tests. |
| `tests/env.test.ts` | Tests `getEnv()` and `isLiveProductionRuntime()` normalization of empty Upstash strings, invalid URL rejection, fail-fast production secret validation, and Next.js build-phase exemption. | Mutates `process.env` in memory. |
| `tests/middleware.test.ts` | Tests `middleware.ts`: unauthenticated `/account` redirect to `/login?next=%2Faccount`, 401/403 on `/api/admin/tags`, redirect for non-admin `/admin`, and 200 pass-through for admin role. | Mocks `@supabase/ssr`. |
| `tests/rate-limit.test.ts` | Tests `checkAiRateLimit()` and `createRateLimitErrorResponse()`: non-production bypass, production 503 fail-closed when Upstash is unconfigured or throws, and 429 with `Retry-After` header on exceeded limit. | Mocks `@upstash/redis` and `@upstash/ratelimit`. |
| `tests/utils.test.ts` | Tests `formatPrice()` (paise to INR), `calculateDiscount()`, `getSafeExternalUrl()` (`javascript:`/`data:` rejection), and `getSafeRedirectUrl()` (open-redirect prevention). | Pure unit tests. |

---

## 2. Verification Commands Executed During Repository Audit

To avoid fabricating test or build outcomes, the following checks were executed directly against the repository in its current state:

### 2.1 TypeScript Check (`npx tsc --noEmit`)
- **Result:** **Exited with code 1** (failed).
- **Observed Diagnostics:**
  1. `.next/types/app/api/search/route.ts(12,13)`: Next.js 15 route type validator rejects the non-HTTP named export `filterAndSortProducts` in `src/app/api/search/route.ts` (App Router route files may only export HTTP verb handlers and Next.js route segment config fields).
  2. `tests/*.test.ts` & `vitest.config.ts`: `Cannot find module 'vitest' or its corresponding type declarations` — `vitest` is not listed in `package.json` or installed in `node_modules`.
  3. `tests/catalog-data.test.ts(23,34)`: Type error passing `product.category` into `Set<...>.has(...)` excluding `"All"`.
  4. `tests/api-routes.test.ts(64-65)`: Implicit `any` on `importOriginal` due to missing `vitest` types.
- **Note on Application Source:** Excluding `.next/types/app/api/search/route.ts` and the `tests/` files, no TypeScript errors were reported in `src/components/`, `src/lib/`, `src/server/`, or `src/app/` page components.

### 2.2 Linter Check (`npm run lint`)
- **Result:** **Exited with code 1** (failed).
- **Observed Output:** `next lint` reported `ESLint must be installed: npm install --save-dev eslint`. Although `eslint.config.mjs` exists, `eslint` and `eslint-config-next` are not installed in `package.json`.

### 2.3 Unit Test Execution (`vitest`)
- **Result:** **Not executable** in the current repository because `vitest` is not installed in `package.json` / `node_modules`, and there is no `"test"` script in `package.json`.

---

## 3. Recommended Testing Strategy for Final Dissertation Evaluation

To validate STITCHFITS rigorously prior to final submission and defense, the following multi-tier testing strategy should be executed after restoring dev dependencies (`vitest`, `eslint`, `eslint-config-next`) and fixing the `filterAndSortProducts` export placement:

| Testing Level | Target Scope | Recommended Metrics / Acceptance Criteria |
| :--- | :--- | :--- |
| **1. Static Verification** | `tsc --noEmit`, `npm run lint`, `npm run build` | 0 TypeScript errors, 0 ESLint errors, successful Next.js production bundle. |
| **2. Unit Testing (Vitest)** | `color-rules.ts`, `utils.ts`, `env.ts`, `rate-limit.ts`, `user-tracker.ts`, `sample-products.ts` | 100% pass rate across all 7 existing test suites + new tests for `user-tracker.ts`. |
| **3. API Integration Testing** | `/api/search`, `/api/stylist`, `/api/assistant`, `/api/try-on`, `/api/admin/tags` | Verify HTTP status codes (200, 400, 401, 403, 413, 429, 503), Zod error payloads, and zero hallucinated IDs from Groq responses. |
| **4. Database & RLS Testing** | Supabase PostgreSQL (`20260904_stitchfits_init.sql`) | Verify triggers (`handle_new_user`, `log_vton_usage`), RPC queries (`search_products`), and RLS isolation between non-admin and admin users. |
| **5. End-to-End Browser Testing** | Desktop (`1440×900`) and Mobile (`375×812`) viewports | Verify auth flows, search filters, stylist quiz completion, lookbook buy modal, try-on upload state transitions, and responsive layout without horizontal overflow. |
| **6. VTON Evaluation (Once Inference Implemented)** | Real VTON model integration | Measure inference latency (seconds/job), failure rate, and qualitative visual fidelity (garment alignment, preservation of user pose/face). |

---

## 4. Results and Discussion (Based Strictly on Current Audit)

- **Strengths Observed:** The codebase demonstrates clean modular separation, strict server-side Zod validation, defensive security checks (RLS, RBAC middleware, URL sanitization, fail-closed production rate limiting), and deterministic fallback logic across all AI endpoints so the application remains usable even without external API keys.
- **Unverified / Pending Empirical Results:** Because `vitest` and `eslint` are absent from `package.json`, `.env.local` has Upstash empty and Razorpay set to placeholders, and Virtual Try-On inference is currently stubbed, **no runtime accuracy, latency, CTR, or VTON image-quality benchmarks have been measured yet**. Any empirical evaluation tables in the final dissertation must be populated only after executing real tests on the completed system.

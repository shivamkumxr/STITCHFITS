# Requirement Analysis

This document specifies the functional, non-functional, hardware, and software requirements derived from the inspected **STITCHFITS** codebase and its planned academic extensions.

---

## 1. Functional Requirements

### FR-1: User Authentication and Session Management
- **FR-1.1:** Users shall be able to register using email, password (minimum 6 characters), and full name via `/signup`.
- **FR-1.2:** Users shall be able to log in via email/password or Google OAuth (`/login`, `/auth/callback`).
- **FR-1.3:** Upon signup in Supabase Auth, a database trigger (`handle_new_user`) shall automatically create a corresponding record in `public.profiles` with default role `user` and tier `free`.
- **FR-1.4:** Protected routes (`/account`, `/try-on`) shall redirect unauthenticated users to `/login?next=<path>`, with open-redirect validation (`getSafeRedirectUrl`).
- **FR-1.5:** Admin routes (`/admin/**`, `/api/admin/**`) shall verify both authentication and `profiles.role = 'admin'`, returning HTTP `401`/`403` for API calls or redirecting unauthorized page requests.

### FR-2: Fashion Discovery and Catalogue Browsing
- **FR-2.1:** The homepage (`/`) shall showcase a multi-slide hero carousel, 4-step value proposition strip, category-filterable trending product grid, curated recommendations, and a 5-look showcase.
- **FR-2.2:** Users shall be able to search and filter products (`/search`, `GET /api/search`) by free-text query (`q`), category, gender (`Women`, `Men`, `Unisex`), occasion, maximum price, and sort order (`relevance`, `newest`, `price_asc`, `price_desc`, `popularity`).
- **FR-2.3:** Users shall be able to browse curated multi-piece outfits (`/looks`) filtered by occasion and inspect detailed styling notes and piece breakdowns (`/looks/[id]`).
- **FR-2.4:** Product detail pages (`/product/[id]`) shall display multi-image galleries, INR pricing, MRP discount percentage, size selection, size guide modal, delivery pincode estimator, and partner buy buttons.

### FR-3: AI Fashion Agent & Styling Workflows
- **FR-3.1:** Users shall be able to complete a 5-parameter style quiz (Occasion, Budget, Gender, Style Preference, Size) on `/stylist` and receive 4–6 ranked outfit recommendations via `POST /api/stylist`.
- **FR-3.2:** Recommendations returned by the LLM shall be validated against the deterministic candidate set; hallucinated `productId` values shall be discarded.
- **FR-3.3:** A floating support assistant (`SupportAssistantWidget`) shall answer user queries on sizing, styling, returns, and try-on usage via `POST /api/assistant`, supporting optional browser voice input and speech synthesis.
- **FR-3.4:** `POST /api/ai-search` shall parse natural-language fashion queries into structured JSON filters (`category`, `gender`, `colors`, `occasion`, `minPriceInRupees`, `maxPriceInRupees`, `sort`). *(Note: Frontend integration pending).*
- **FR-3.5:** Admin users shall be able to generate up to 8 lowercase fashion taxonomy tags for a product title/category/description via `POST /api/admin/tags`.

### FR-4: Virtual Try-On (VTON) Pipeline
- **FR-4.1:** Users on `/try-on` or `/looks/[id]` shall be able to select a garment/look and upload a portrait photo (`JPG`, `PNG`, `WEBP`, maximum 10 MB).
- **FR-4.2:** `POST /api/try-on` shall validate image MIME type, base64 integrity, byte size, or HTTPS URL scheme.
- **FR-4.3:** For authenticated users, the system shall check daily usage against `vton_usage` (Free: 5/day; Pro: 100/day), upload the image to the Supabase `try-on-images` bucket, generate a 3600-second signed URL, and insert a prioritized row into `try_on_jobs`.
- **FR-4.4 (Planned):** An asynchronous inference worker shall process `queued` records in `try_on_jobs`, run a Virtual Try-On model, store the synthesized result image, and update `status` to `done` or `failed`.

### FR-5: Affiliate Commerce & Tracking
- **FR-5.1:** Products and curated looks shall display outbound affiliate links for Ajio, Myntra, Amazon, and Flipkart using `rel="noopener noreferrer sponsored"` and validated `http`/`https` schemes.
- **FR-5.2:** Client-side behavioural tracking (`user-tracker.ts`) shall store recent views, selections, search queries, category/tag dwell time, and affiliate clicks in `localStorage` to rank personalized products and looks.

---

## 2. Non-Functional Requirements

| Category | Requirement Specification | Implementation Evidence |
| :--- | :--- | :--- |
| **Performance** | Low-latency SSR/RSC rendering and sub-10s AI API timeouts | `AbortController` timeouts (8s on `/api/ai-search`, `/api/assistant`, `/api/admin/tags`; 10s on `/api/stylist`); Next.js `Image` optimization; PostgreSQL GIN & B-tree indexes. |
| **Scalability** | Stateless API routes and managed Postgres/Redis services | Next.js App Router dynamic routes, Supabase Postgres connection, Upstash Redis sliding-window rate limiter (15 req / 60s per IP). |
| **Security** | Protection against XSS, open redirects, privilege escalation, and secret leakage | Supabase RLS policies, `is_admin()` security-definer check, Zod input validation, `getSafeExternalUrl()`, `getSafeRedirectUrl()`, server-only `GROQ_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. |
| **Availability & Resilience** | Graceful degradation when external APIs or DB are unreachable | Sample catalogue fallback in `/api/search` and `/api/stylist`; regex/keyword/popularity fallbacks when `GROQ_API_KEY` is absent or times out. |
| **Accessibility & Responsiveness** | Usable across mobile (375px+) and desktop (1440px+) with reduced-motion support | Responsive CSS grid (`site-container`), `focus-visible` outlines, ARIA attributes on tabs/dialogs, `@media (prefers-reduced-motion: reduce)` in `globals.css` and `HeroSection.tsx`. |
| **Maintainability** | Strict TypeScript typing and modular directory separation | `"strict": true` in `tsconfig.json`; separated `components/`, `lib/`, `server/`, `types/`, and `tests/`. |

---

## 3. Hardware Requirements

### 3.1 Development & Deployment Environment (Current Architecture)
Because AI LLM inference (Groq Cloud) and database/storage operations (Supabase) are cloud-hosted, local development and serverless web hosting have modest hardware requirements:
- **Developer Workstation:** 64-bit CPU (Intel Core i5 / AMD Ryzen 5 or higher), minimum 8 GB RAM (16 GB recommended for Next.js dev server + browser), 2 GB free disk space, stable broadband internet connection.
- **Production Web Host (Vercel / Node.js Serverless):** Standard Node.js 20+/22+ serverless runtime (1–2 GB memory per function).
- **Client Device:** Any modern smartphone, tablet, or desktop computer capable of running a contemporary web browser (Chrome, Edge, Safari, Firefox).

### 3.2 Extended Hardware Requirements (For Proposed Local/Self-Hosted VTON Inference)
If the planned deep-learning Virtual Try-On model (e.g., IDM-VTON or diffusion-based garment transfer) is self-hosted rather than consumed via an external inference API:
- **GPU Accelerator:** NVIDIA GPU with ≥ 16 GB–24 GB VRAM (e.g., NVIDIA T4, A10G, L4, or RTX 4090) supporting CUDA 12.x for FP16 diffusion inference.
- **System Memory & Storage:** ≥ 32 GB RAM and ≥ 50 GB SSD storage for model checkpoints, PyTorch/Diffusers dependencies, and temporary image buffers.

---

## 4. Software Requirements

### 4.1 Verified Current Software Stack
- **Operating System:** Windows / macOS / Linux (developed on Windows; deployable on Linux serverless containers).
- **Runtime & Package Manager:** Node.js (tested with `@types/node` `^22.13.5`) and npm (`package-lock.json`).
- **Frontend Framework:** Next.js `^15.5.28`, React `^19.0.0`, TypeScript `^5.7.3`, Tailwind CSS `^4.0.9`.
- **Backend & Database:** Supabase (`@supabase/supabase-js` `^2.49.1`, `@supabase/ssr` `^0.5.2`), PostgreSQL with `pg_trgm` and `pgcrypto` extensions.
- **AI & Validation:** `groq-sdk` `^0.15.0` (targeting `llama-3.3-70b-versatile`), `zod` `^3.24.2`, `zustand` `^5.0.3`.
- **Rate Limiting:** `@upstash/ratelimit` `^2.2.0`, `@upstash/redis` `^1.39.0`.
- **Browser APIs:** Web Storage API (`localStorage`), FileReader API, Web Speech API (`SpeechRecognition` / `SpeechSynthesis`).

### 4.2 Missing / Planned Software Dependencies
- **Testing & Linting Tools (Referenced in repo but absent from `package.json`):** `vitest` (referenced in `vitest.config.ts` and `tests/*.test.ts`), `eslint` and `eslint-config-next` (referenced in `eslint.config.mjs` and `npm run lint`).
- **Proposed AI Agent & VTON Additions:** `@langchain/langgraph` (or Python LangGraph microservice), external VTON inference API/SDK (e.g., Replicate, Hugging Face Inference Endpoints, or Fal.ai) or Python PyTorch/Diffusers worker, and an image preprocessing library (`sharp` or OpenCV/MediaPipe).

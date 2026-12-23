# StitchFits

**Style. Stitched Different.**

An AI-powered fashion discovery, personal styling, and virtual try-on platform for curated Indian D2C wardrobes. Upload a photo to preview garments on yourself, get catalogue-grounded outfit recommendations, and click through to verified partner stores.

**Live Production App:** [https://stitchfits.vercel.app](https://stitchfits.vercel.app)  
**GitHub Repository:** [https://github.com/shivamkumxr/STITCHFITS](https://github.com/shivamkumxr/STITCHFITS)

---

## Live Links

- **Homepage:** https://stitchfits.vercel.app
- **Search & Catalogue:** https://stitchfits.vercel.app/search
- **Curated Looks:** https://stitchfits.vercel.app/looks
- **AI Stylist & Agent:** https://stitchfits.vercel.app/stylist
- **Virtual Try-On Studio:** https://stitchfits.vercel.app/try-on

---

## Overview & Problem Statement

Online fashion shoppers face two persistent friction points: too many unfiltered options across multiple stores, and uncertainty about how a garment will look on their own body before buying.

STITCHFITS brings catalogue discovery, conversational styling, and virtual try-on into a single workflow:

- **No hallucinated products:** AI recommendations are filtered and validated strictly against actual catalogue records before reaching the client.
- **Fit confidence before checkout:** Users preview catalogue garments directly on their own photo with **FASHN VTON v1.5** rather than static overlays.
- **Safe affiliate commerce:** Outbound partner links go through a server-side tracking redirect (`/api/out/[productId]`) with open-redirect protection and `rel="sponsored noopener noreferrer"` attributes.
- **Production-oriented guardrails:** Fail-closed Upstash Redis rate limiting in production, server-side SSRF validation for media URLs, sanitized AI error logging, and strict Row Level Security (RLS) assumptions on Supabase.

---

## Engineering Highlights

### AI Fashion Assistant (`/api/assistant`, floating widget)
- Single-intent conversational routing (greeting, product search, category search, size help, recommendations, wedding/festive styling, delivery/return policies, product details, virtual try-on).
- Short-turn conversation context grounded in real catalogue gender, category, colour, and availability filters.
- Plain conversational output sanitizer (strips Markdown tables, raw HTML/SVG/JSON, and formatting artifacts).
- Voice input and Web Speech API readout support where available in the browser.

### AI Stylist & Multi-Step Agent (`/stylist`, `/api/stylist`, `/api/agent`)
- 5-step Style Quiz paired with a color-harmony rules engine (`/api/stylist`).
- Multi-step LangGraph tool-calling agent powered by Groq (`openai/gpt-oss-120b`) with HTTP 429-aware bounded retry and free-tier fallback models (`openai/gpt-oss-20b`, `qwen/qwen3.8-27b`).
- Authenticated session history via `/api/agent/sessions`.

### Virtual Try-On Studio (`/try-on`, `/api/try-on`, `/api/try-on/[jobId]`)
- Real garment try-on powered by **FASHN VTON v1.5** (`fashn-ai/fashn-vton-1.5`, Apache 2.0) through Hugging Face Spaces Gradio API.
- Full-body photo validation (JPG/PNG/WEBP, 256px–4096px, max 10 MB) and explicit user consent validation on the server.
- Interactive before/after comparison slider and authenticated Cloudinary persistence (`stitchfits/try-on-results`).
- Fair daily allowance (`20` successful generations per user per day): failed, timed-out, or quota-blocked runs do not deduct from the cap. Concurrent polling is protected by atomic job-completion transitions and idempotent usage accounting.
- Strict SSRF hardening: allowlisted Cloudinary and Supabase hosts/paths for input URLs, exact Space origin validation before forwarding `HF_TOKEN` on SSE output downloads, redirect rejection, content-type and binary signature checks, and streaming 10 MB download limits.

### Product Discovery & Curated Looks (`/`, `/search`, `/product/[id]`, `/looks`, `/looks/[id]`)
- Browse Men's, Women's, and Unisex collections with filters for category, occasion, colour, size, and INR budget.
- Shoppable editorial looks with piece-by-piece breakdowns and partner buy links.
- Server-side affiliate redirect tracking (`/api/out/[productId]`) with privacy headers (`no-store`, `no-referrer`, `noindex`, `nosniff`) and service-role event recording.
- Falls back cleanly to built-in sample catalogue data (`src/lib/data/sample-products.ts`) when the remote Supabase catalogue tables are empty.

### Authentication, Profiles & Wishlist (`/login`, `/signup`, `/forgot-password`, `/reset-password`, `/account`)
- Supabase Auth with email/password signup, email confirmation, password reset, and Google OAuth support (when configured in Supabase Dashboard).
- Trusted-origin redirect validation (`src/lib/auth/origin.ts`) preventing spoofed `Origin`/`X-Forwarded-Host`/`Host` redirections in production.
- Neutral signup, resend, and password-reset responses with redacted auth error logging to limit email enumeration and avoid logging credentials/PII.
- Wishlist management (`/api/wishlist`), profile updates (`/api/account/profile`), and try-on history.

### Admin Dashboard (`/admin`, `/api/admin/*`)
- Role-based access control (`profiles.role = 'admin'`).
- Product CRUD (`/api/admin/products`, `/api/admin/products/[id]`) with audit-log error reporting (`auditLogged` / `auditWarning`).
- AI tag generation (`/api/admin/tags`).
- User access management routed exclusively through the `public.admin_update_user_access()` RPC (`/api/admin/users`).
- Aggregate analytics (`/api/admin/analytics`) using count-only server-side VTON metrics.

---

## Screenshots

No committed UI screenshots are currently included in this repository (previous dissertation screenshots were removed during repository cleanup). You can inspect the live interface directly at [https://stitchfits.vercel.app](https://stitchfits.vercel.app).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js 15 (`^15.5.28`, App Router), React 19, TypeScript (strict), Tailwind CSS v4, Lucide React |
| **Fonts** | `next/font/google` (`Inter`, `Fraunces`) |
| **Backend & Auth** | Next.js Route Handlers, Server Actions, Supabase Auth & PostgreSQL (`@supabase/ssr`, `@supabase/supabase-js`) |
| **AI & Agents** | Groq SDK (`groq-sdk`), `@langchain/groq`, `@langchain/langgraph`, `@langchain/core` (`openai/gpt-oss-120b` primary) |
| **Virtual Try-On** | FASHN VTON v1.5 (`fashn-ai/fashn-vton-1.5`) via Hugging Face Spaces Gradio API |
| **Media Storage** | Cloudinary (signed uploads & authenticated delivery URLs) |
| **Cache & Rate Limiting** | Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) |
| **Validation** | Zod |
| **Testing & Linting** | Vitest (`26` test files, `162` tests), ESLint 9 (`eslint-config-next`) |
| **Deployment** | Vercel ([https://stitchfits.vercel.app](https://stitchfits.vercel.app)) |

> **Note:** Automated browser regression tooling (Playwright) is not currently configured in `package.json`; the repository test suite uses Vitest (`npm test`).

---

## Architecture Overview

```text
Browser (Next.js App Router UI)
  ├── Public discovery: /, /search, /product/[id], /looks, /stylist
  ├── Protected pages:  /account, /try-on, /admin
  └── Client trackers & floating SupportAssistantLoader
          │
          ▼
Next.js Middleware (src/middleware.ts)
  └── Refreshes Supabase SSR session cookies & guards protected routes
          │
          ▼
Next.js API Route Handlers (src/app/api/*) & Server Actions (src/server/actions/*)
  ├── /api/search, /api/looks, /api/products/[id], /api/recommendations
  │     └── Upstash Redis cache → Supabase Postgres (fallback: sample-products.ts)
  ├── /api/assistant, /api/ai-search, /api/stylist, /api/agent
  │     └── Fail-closed Upstash rate limit → Groq (openai/gpt-oss-120b + fallback) + LangGraph tools
  ├── /api/try-on, /api/try-on/[jobId], /api/media/signature
  │     └── Auth + consent + SSRF check → FASHN VTON v1.5 HF Space SSE
  │         → Origin/redirect/MIME/10MB-verified output download
  │         → Cloudinary authenticated upload → Atomic DB completion & quota accounting
  ├── /api/out/[productId]
  │     └── Validated affiliate redirect + service-role affiliate_click tracking
  ├── /api/events, /api/wishlist, /api/account/profile
  │     └── Strict event allowlist, ownership checks & rate limiting
  └── /api/admin/*
        └── Verified admin RBAC → CRUD + audit logs + admin_update_user_access RPC + aggregate metrics
```

### Repository Structure

```text
Stitchfits/
├── public/
│   └── images/                 # Editorial campaign & lookbook image assets
├── src/
│   ├── app/                    # App Router pages & API route handlers
│   │   ├── account/            # Profile, wishlist & try-on history
│   │   ├── admin/              # Analytics, product CRUD & user management
│   │   ├── api/                # REST endpoints (see architecture overview)
│   │   ├── auth/callback/      # Supabase OAuth / email callback handler
│   │   ├── forgot-password/    # Password reset request flow
│   │   ├── legal/              # Privacy, terms, refunds & shipping policies
│   │   ├── login/ & signup/    # Authentication pages
│   │   ├── looks/              # Curated look archive & detail views
│   │   ├── product/[id]/       # Product detail, size guide & try-on CTA
│   │   ├── reset-password/     # Password reset completion page
│   │   ├── search/             # Filtered catalogue search
│   │   ├── stylist/            # Style Quiz & LangGraph AI agent workspace
│   │   └── try-on/             # Virtual Try-On studio & comparison slider
│   ├── components/             # UI, home, layout, product, stylist, assistant & try-on components
│   ├── lib/
│   │   ├── admin/              # Aggregate count-only VTON metrics helper
│   │   ├── ai/                 # LangGraph agent, tools, intent router, Groq client, redactor, sanitizer
│   │   ├── auth/               # Safe auth origin & admin RBAC helpers
│   │   ├── catalog/            # Supabase repository & demo fallback
│   │   ├── data/               # Sample products & curated looks fallback datasets
│   │   ├── recommendations/    # Rule & preference scoring engine
│   │   ├── search/             # Product filtering utilities
│   │   ├── stylist/            # Color-harmony rules
│   │   ├── supabase/           # Browser, server, admin & profile clients
│   │   ├── validations/        # Env & stylist Zod schemas
│   │   └── vton/               # FASHN Gradio adapter, SSRF url-security, validation, quota, capabilities
│   ├── server/actions/         # Auth server actions
│   ├── middleware.ts           # SSR auth refresh & route guards
│   └── types/                  # TypeScript & database definitions
├── supabase/
│   ├── migrations/             # Historical SQL schemas & RLS migrations
│   └── seed.sql                # Optional seed data (review before running on live DBs)
└── tests/                      # Vitest unit, security & route regression suites (26 files)
```

---

## Local Setup & Installation

### Prerequisites

- **Node.js 20+** (verified locally with Node `v25.2.1` and npm `11.6.2`)
- Accounts/keys for Supabase, Groq, Cloudinary, Upstash Redis, and (optionally) a Hugging Face access token

### 1. Clone and install

```bash
git clone https://github.com/shivamkumxr/STITCHFITS.git
cd STITCHFITS
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and populate your own credentials. **Never commit `.env.local`.**

```bash
cp .env.example .env.local
```

### 3. Database setup (new Supabase projects only)

For a **brand-new, empty** Supabase project, apply the migrations in `supabase/migrations/` in chronological order in the Supabase SQL Editor:

1. `20260904_stitchfits_init.sql`
2. `20261218_stitchfits_full_schema.sql`
3. `20261219_vton_fashn_updates.sql`

> **Warning:** Do **not** re-run historical migrations or `supabase/seed.sql` Part 2 blindly on an existing production database without reviewing diffs first (`20261219_vton_fashn_updates.sql` removes non-completed rows from `vton_usage`, and Part 2 of `seed.sql` contains unconditional `UPDATE` statements).

### 4. Run development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Verification scripts

```bash
npm run lint                            # ESLint (flat config)
npx tsc --noEmit --incremental false    # Strict TypeScript check
npm test                                # Vitest unit & regression suite
npm run build                           # Optimized production build
npm run start                           # Run built production server
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in your keys (never commit `.env.local`).

All runtime variables below are derived from `.env.example`, `src/lib/validations/env.ts`, and direct `process.env.*` references in `src/`. Never put server-only secrets behind `NEXT_PUBLIC_*`.

| Variable | Scope | Production | Description |
| :--- | :--- | :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Client & Server | Recommended (default `http://localhost:3000`) | Canonical site origin used for metadata and trusted auth redirect validation. |
| `NEXT_PUBLIC_SUPABASE_URL` | Client & Server | Required | Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Client & Server | Required | Supabase public anon key for SSR/browser sessions. |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Required | Privileged Supabase key used only in trusted server handlers (e.g., VTON jobs, `/api/out` click tracking, aggregate metrics). |
| `NEXT_PUBLIC_GROQ_MODEL` | Client & Server | Optional (default `openai/gpt-oss-120b`) | Primary free-tier Groq model ID used by the agent, assistant, stylist, AI search, and admin tagger. |
| `GROQ_API_KEY` | Server only | Required | Groq API key for LLM completions and LangGraph tool calling. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Client & Server | Required for uploads/VTON | Cloudinary cloud name; also used to allowlist trusted try-on media URLs. |
| `CLOUDINARY_API_KEY` | Server only | Required for uploads/VTON | Cloudinary API key for signed uploads. |
| `CLOUDINARY_API_SECRET` | Server only | Required for uploads/VTON | Cloudinary API secret for upload signatures and authenticated asset storage. |
| `CLOUDINARY_UPLOAD_PRESET` | Server / Schema | Optional | Optional Cloudinary upload preset name referenced in `.env.example` and env schema. |
| `UPSTASH_REDIS_REST_URL` | Server only | Required | Upstash Redis REST endpoint for caching, rate limiting, and VTON quota tracking. |
| `UPSTASH_REDIS_REST_TOKEN` | Server only | Required | Upstash Redis REST token. |
| `VTON_PROVIDER` | Server only | Optional (default `fashn-hf`) | Virtual Try-On adapter identifier. |
| `VTON_API_URL` | Server only | Optional (default `https://fashn-ai-fashn-vton-1-5.hf.space`) | Base HTTPS URL of the Hugging Face Space hosting FASHN VTON v1.5; also enforces exact output-download origin validation. |
| `VTON_API_KEY` | Server only | Optional | Optional bearer token for custom/private VTON endpoints. |
| `HF_TOKEN` | Server only | Recommended | Hugging Face access token for authenticated ZeroGPU queue priority/quota on the FASHN Space. |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Server schema | Optional (unused) | Present as optional fields in `src/lib/validations/env.ts`; checkout is affiliate-redirect only. |
| `NEXT_DIST_DIR` | Build only | Optional | Overrides Next.js build output directory (used for isolated builds). |

> **Note:** In development, if `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` are unset, rate limiting runs in development bypass mode. In production (`NODE_ENV === "production"`), missing/placeholder Supabase, Groq, or Upstash credentials fail env validation and AI/try-on endpoints fail closed.

</details>

## User Guide

### Browsing & Navigation
- Open [https://stitchfits.vercel.app](https://stitchfits.vercel.app) to browse featured collections, trending items, and curated looks.
- Use `/search` to filter by gender, category, occasion, colour, size, or INR budget.
- Click any product to view details, sizing information, and the **AI Virtual Try-On** CTA. Outbound partner store links open externally in a new tab.

### Accounts & Authentication
- Public (no login required): Homepage, `/search`, `/product/[id]`, `/looks`, `/looks/[id]`, `/stylist` quiz/chat, floating AI assistant widget, legal pages, and `/api/out/[productId]` redirects.
- Authentication required: `/account` (profile, saved preferences, try-on history), wishlist persistence (`/api/wishlist`), `/try-on` studio submissions, saved agent sessions (`/api/agent/sessions`), and media upload signatures.
- Admin role required (`profiles.role = 'admin'`): `/admin` and `/api/admin/*`.
- Register at `/signup` and confirm your email address, or sign in at `/login`. Use `/forgot-password` to request a recovery link.

### Using the AI Fashion Assistant & Stylist
- Open the floating assistant widget anywhere on the site for concise shopping help, size guidance, wedding/festive suggestions, or store policy questions.
- Visit `/stylist` to complete the 5-step Style Quiz or chat with the multi-step AI Stylist Agent.

### Using Virtual Try-On (`/try-on`)
1. Sign in to your account and accept the explicit photo-processing consent checkbox.
2. Upload a clear, well-lit, front-facing **person photo**:
   - Formats: `JPG`, `PNG`, or `WEBP`
   - Dimensions: `256px` to `4096px` on each side
   - File size: max `10 MB`
3. Select a garment from the STITCHFITS catalogue and submit.
4. Wait for the FASHN VTON v1.5 Gradio queue to complete, then drag the Before/After slider to compare results.
5. **Free-tier limits:** Inference runs on a shared Hugging Face ZeroGPU Space, so queues, cold starts, rate limits, or temporary daily ZeroGPU exhaustion can occur. Successful runs are capped at `20` per user per day; failed, timed-out, or quota-blocked runs do not count against your allowance.

---

## Deploying to Vercel

1. Import the GitHub repository [`shivamkumxr/STITCHFITS`](https://github.com/shivamkumxr/STITCHFITS) in Vercel (production branch: `main`, root directory: `.`).
2. Keep the default Next.js framework preset (`npm install`, `npm run build`, output `.next`).
3. Add all required **Production** and **Preview** environment variables listed in the table above (keep `NEXT_PUBLIC_GROQ_MODEL=openai/gpt-oss-120b` and `NEXT_PUBLIC_SITE_URL=https://stitchfits.vercel.app` for Production). Never commit secrets or enable `DEBUG=true` in Vercel runtime env vars.
4. In **Supabase Dashboard → Authentication → URL Configuration**, add `https://stitchfits.vercel.app/auth/callback` (and your Preview URL pattern if testing previews) to **Redirect URLs**.
5. Deploy from the pushed `main` commit and verify `/`, `/search`, `/login`, `/signup`, `/api/search`, and security headers in the response.

---

## Known Limitations & Troubleshooting

- **Shared ZeroGPU Try-On Availability:** Because FASHN VTON v1.5 runs on a free Hugging Face Space, heavy traffic can cause queue delays, timeouts, or temporary ZeroGPU quota errors. Configure a server-side `HF_TOKEN` for better quota reliability.
- **Catalogue Fallback:** If the remote Supabase `products` and `curated_looks` tables have zero rows, STITCHFITS serves `src/lib/data/sample-products.ts` and `src/lib/data/looks-data.ts` so discovery pages still render. Populate the remote DB safely before expecting DB-backed edits or admin CRUD changes to appear.
- **Google OAuth:** The "Continue with Google" flow requires enabling the Google provider and configuring callback URLs in the Supabase Dashboard.
- **Rate Limiting Fail-Closed:** If `UPSTASH_REDIS_REST_URL` or `UPSTASH_REDIS_REST_TOKEN` is missing or unreachable in production, AI and try-on endpoints intentionally return service-unavailable/rate-limit errors instead of running unprotected.
- **Unified Affiliate Redirects:** `ProductCard` routes outbound clicks through `/api/out/[productId]`; some secondary product/look/stylist components still link directly to partner URLs.
- **Non-Atomic Admin Audit Writes:** Product create/update endpoints report `auditLogged: false` with an `auditWarning` if inserting into `audit_logs` fails after a product write.

---

## Team & Contributors

Verified from repository Git history:

- **Shivam Kumar** ([@shivamkumxr](https://github.com/shivamkumxr)) — Repository author and commits covering application development, environment hardening, Groq model fallback, and release documentation.

<!-- Editable placeholder: add any additional contributors here once verified
- **[Contributor Name]** ([@github-username](https://github.com/github-username)) — [Verified role/contribution]
-->

---

## License

License terms are not yet specified in a root `LICENSE` file. Add one if you intend to distribute this project under an open-source license. Note that the upstream **FASHN VTON v1.5** model is licensed under Apache 2.0.

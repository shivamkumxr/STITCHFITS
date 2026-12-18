# STITCHFITS

**Style that knows you.**  
An AI-powered fashion discovery, personal styling, affiliate commerce, and Virtual Try-On platform built for curated Indian D2C wardrobes.

**Live Production App (Vercel):** [https://stitchfits.vercel.app](https://stitchfits.vercel.app)  
**GitHub Repository:** [https://github.com/shivamkumxr/STITCHFITS](https://github.com/shivamkumxr/STITCHFITS)

---

## Live Deployment Links

- **Homepage:** https://stitchfits.vercel.app
- **AI Stylist & Agent:** https://stitchfits.vercel.app/stylist
- **AI Virtual Try-On Studio:** https://stitchfits.vercel.app/try-on
- **Curated Looks:** https://stitchfits.vercel.app/looks
- **Search & Catalogue:** https://stitchfits.vercel.app/search

---

## Key Features

- **Curated Fashion Discovery & Affiliate Commerce:** Browse Men's, Women's, and Unisex collections, filter by category, occasion, colour, size, and INR budget, inspect curated shoppable looks (`/looks`), and open verified external partner store links (Myntra, Ajio, Amazon, Flipkart).
- **AI Stylist & Support Assistant (`/stylist`, `/api/agent`, `/api/assistant`):**
  - Single-intent routing and short-turn conversation memory with strict inventory, gender, and category grounding.
  - Multi-step LangGraph tool-calling agent powered by Groq (`openai/gpt-oss-120b` with automatic model fallback) alongside a 5-step Style Quiz and color-harmony rules engine (`/api/stylist`).
  - Voice input & Web Speech API output with sanitized plain conversational text.
- **AI Virtual Try-On Studio (`/try-on`, `/api/try-on`):**
  - Live garment try-on powered by **FASHN VTON v1.5** (`fashn-ai/fashn-vton-1.5`, Apache 2.0) via Hugging Face Spaces Gradio API.
  - Interactive Before/After comparison slider, full-body photo validation (JPG/PNG/WEBP, 256px–4096px, 10MB max), `20` successful generations/day cap (failed/quota runs do not deduct), and authenticated Cloudinary persistence (`stitchfits/try-on-results`).
- **Authentication & User Profiles (`/signup`, `/login`, `/account`):**
  - Supabase Auth with protected routes, middleware session refresh, password recovery (`/forgot-password`, `/reset-password`), wishlist, styling preferences, and try-on history.
- **Admin Dashboard (`/admin`):**
  - Role-based access control (`profiles.role = 'admin'`), product CRUD, AI tag generation (`/api/admin/tags`), user management, and analytics (`/api/admin/analytics`).
- **Caching & Production Rate Limiting:**
  - Upstash Redis caching (catalogue, looks, recommendations) with automatic cache invalidation and fail-closed sliding-window rate limiting in production.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js 15 (`15.5.28` App Router), React 19, TypeScript (strict) |
| **Styling & UI** | Tailwind CSS v4, `next/font/google` (`Inter`, `Fraunces`), Lucide React |
| **Database & Auth** | Supabase (PostgreSQL, Auth, SSR cookies, Row Level Security) |
| **AI & Orchestration** | Groq SDK, `@langchain/groq`, `@langchain/langgraph`, `@langchain/core` |
| **Virtual Try-On** | FASHN VTON v1.5 (`fashn-ai/fashn-vton-1.5` via Hugging Face Gradio API) |
| **Media Storage** | Cloudinary (signed server-side uploads & authenticated delivery URLs) |
| **Rate Limiting & Cache** | Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) |
| **Validation & State** | Zod, Zustand |
| **Testing** | Vitest (`17` test files, `83` tests) |
| **Deployment** | Vercel ([https://stitchfits.vercel.app](https://stitchfits.vercel.app)) |

---

## Project Structure

```text
Stitchfits/
├── public/                     # Static assets & sample images
├── src/
│   ├── app/                    # Next.js App Router pages & API route handlers
│   │   ├── account/            # User account, wishlist & try-on history
│   │   ├── admin/              # Admin analytics, product CRUD & user management
│   │   ├── api/                # REST endpoints (agent, assistant, stylist, try-on, media, search, admin)
│   │   ├── auth/               # Supabase auth callback handler
│   │   ├── legal/              # Privacy, terms, shipping & refund policies
│   │   ├── login/ & signup/    # Authentication flows
│   │   ├── looks/              # Curated outfit lookbooks
│   │   ├── product/[id]/       # Product details, size guide & "AI Virtual Try-On" CTA
│   │   ├── search/             # Filtered catalogue search
│   │   ├── stylist/            # Style Quiz & AI Fashion Agent workspace
│   │   └── try-on/             # FASHN VTON v1.5 studio & comparison slider
│   ├── components/             # UI, product cards, try-on studio, assistant & stylist chat
│   ├── lib/
│   │   ├── ai/                 # LangGraph agent, tools, intent router, text sanitizer, Groq client
│   │   ├── catalog/            # Supabase product repository & demo fallback
│   │   ├── recommendations/    # Rule & preference-based scoring engine
│   │   ├── supabase/           # Browser, server, admin & profile helpers
│   │   ├── validations/        # Env & API Zod schemas
│   │   └── vton/               # FASHN Gradio adapter, image validation, quota & capabilities
│   ├── middleware.ts           # Auth session refresh & route protection
│   └── types/                  # TypeScript & database schema types
├── supabase/
│   ├── migrations/             # SQL schemas & RLS policies
│   └── seed.sql                # Initial product & look seed data
└── tests/                      # Vitest unit & route regression suites
```

---

## Environment Variables

Copy `.env.example` to `.env.local` and configure your credentials (never commit `.env.local`):

```env
NEXT_PUBLIC_SITE_URL=http://localhost:3000

# Supabase (Database & Auth)
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

# Groq AI (Fashion Agent & Tagging)
NEXT_PUBLIC_GROQ_MODEL=openai/gpt-oss-120b
GROQ_API_KEY=

# Cloudinary (Product, User Upload & Try-On Media)
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_UPLOAD_PRESET=

# Upstash Redis (Caching & Rate Limiting)
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Virtual Try-On Inference Provider (FASHN VTON v1.5 Hugging Face Space)
VTON_PROVIDER=fashn-hf
VTON_API_URL=https://fashn-ai-fashn-vton-1-5.hf.space
VTON_API_KEY=
# Recommended server-side Hugging Face token for authenticated ZeroGPU quota
HF_TOKEN=
```

---

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Apply Supabase SQL migrations

Run the migrations in `supabase/migrations/` (in chronological order) and optionally `supabase/seed.sql` inside your Supabase SQL Editor:

1. `20260904_stitchfits_init.sql`
2. `20261218_stitchfits_full_schema.sql`
3. `20261219_vton_fashn_updates.sql`

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Scripts & Verification

```bash
npm run dev          # Start Next.js development server
npm run build        # Create optimized production build
npm run start        # Start production server
npx tsc --noEmit     # Strict TypeScript check
npm run lint         # ESLint check
npm test             # Run Vitest suite (17 files, 83 tests)
```

---

## Security Notes

- Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `CLOUDINARY_API_SECRET`, `UPSTASH_REDIS_REST_TOKEN`, `HF_TOKEN`) are never exposed to client bundles.
- Production AI and Virtual Try-On endpoints fail closed when Upstash Redis rate limiting is unreachable or unconfigured.
- Affiliate partner links include `rel="noopener noreferrer sponsored"` and product IDs returned by the AI Stylist are validated strictly against catalogue records.

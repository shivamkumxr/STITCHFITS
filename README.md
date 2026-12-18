# StitchFits

**Upload one photo, see the outfit on yourself, then buy it from Myntra or Ajio.**

StitchFits pairs an AI stylist that only recommends what's actually in the catalogue with a virtual try-on studio, built for curated Indian D2C wardrobes.

**[Live app](https://stitchfits.vercel.app)** · **[Try-On Studio](https://stitchfits.vercel.app/try-on)** · **[AI Stylist](https://stitchfits.vercel.app/stylist)**

<!-- TODO: add a GIF of the try-on before/after slider here. This is the single highest-impact change.
![StitchFits try-on demo](public/demo-tryon.gif)
-->

---

## Why I built this

<!-- TODO: write 2-3 lines in your own words. What problem did you see in online fashion (fit doubt? too many choices? returns?) and why did you pick this approach? -->

---

## Engineering Highlights

- **No hallucinated products.** Every product ID the AI stylist returns is validated against the catalogue database before it reaches the user.
- **Fails closed in production.** If Upstash Redis rate limiting is unreachable or unconfigured, the AI and try-on endpoints refuse requests instead of running unprotected.
- **Fair quota handling.** Failed or quota-hit try-on runs don't count toward the 20 generations/day cap.
- **Tested.** 17 test files, 83 Vitest tests covering unit logic and route regressions.
- **Strict TypeScript** across Next.js 15 (App Router) and React 19.

---

## Features

### AI Stylist (`/stylist`)
- Remembers your last few messages and stays grounded in real inventory, gender, and category.
- Multi-step LangGraph agent on Groq (`openai/gpt-oss-120b`, with automatic model fallback).
- 5-step Style Quiz with a colour-harmony rules engine.
- Voice input and spoken replies via the Web Speech API.

### Virtual Try-On Studio (`/try-on`)
- Live garment try-on using **FASHN VTON v1.5** (Apache 2.0) through the Hugging Face Spaces Gradio API.
- Before/After comparison slider.
- Photo validation: JPG/PNG/WEBP, 256px-4096px, max 10MB.
- Results saved to Cloudinary for signed-in users.

### Discovery and Commerce
- Men's, Women's, and Unisex collections with filters for category, occasion, colour, size, and INR budget.
- Curated shoppable looks (`/looks`).
- Verified affiliate links to Myntra, Ajio, Amazon, and Flipkart.

### Accounts and Admin
- Supabase Auth: signup, login, password recovery, wishlist, styling preferences, try-on history.
- Admin dashboard (`/admin`): role-based access, product CRUD, AI tag generation, user management, analytics.

### Caching
- Upstash Redis caches the catalogue, looks, and recommendations, with automatic invalidation.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript (strict) |
| **Styling** | Tailwind CSS v4, `next/font/google` (Inter, Fraunces), Lucide React |
| **Database & Auth** | Supabase (PostgreSQL, Auth, SSR cookies, Row Level Security) |
| **AI** | Groq SDK, `@langchain/groq`, `@langchain/langgraph`, `@langchain/core` |
| **Virtual Try-On** | FASHN VTON v1.5 via Hugging Face Gradio API |
| **Media** | Cloudinary (signed server-side uploads, authenticated delivery) |
| **Cache & Rate Limit** | Upstash Redis (`@upstash/redis`, `@upstash/ratelimit`) |
| **Validation & State** | Zod, Zustand |
| **Testing** | Vitest |
| **Deployment** | Vercel |

---

## Getting Started

### 1. Install

```bash
npm install
```

### 2. Configure environment

Copy `.env.example` to `.env.local` and fill in your keys (never commit `.env.local`).

<details>
<summary>Environment variables</summary>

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

# Virtual Try-On (FASHN VTON v1.5 Hugging Face Space)
VTON_PROVIDER=fashn-hf
VTON_API_URL=https://fashn-ai-fashn-vton-1-5.hf.space
VTON_API_KEY=
# Recommended: server-side Hugging Face token for authenticated ZeroGPU quota
HF_TOKEN=
```

</details>

### 3. Apply Supabase migrations

Run these in the Supabase SQL Editor, in order (optionally `supabase/seed.sql` after):

1. `20260904_stitchfits_init.sql`
2. `20261218_stitchfits_full_schema.sql`
3. `20261219_vton_fashn_updates.sql`

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Scripts

```bash
npm run build        # Production build
npm run start        # Production server
npx tsc --noEmit     # Strict TypeScript check
npm run lint         # ESLint
npm test             # Vitest (17 files, 83 tests)
```

---

## Project Structure

```text
Stitchfits/
├── public/                     # Static assets
├── src/
│   ├── app/                    # App Router pages and API routes
│   │   ├── account/            # Profile, wishlist, try-on history
│   │   ├── admin/              # Analytics, product CRUD, users
│   │   ├── api/                # agent, assistant, stylist, try-on, media, search, admin
│   │   ├── looks/              # Curated outfit lookbooks
│   │   ├── product/[id]/       # Product details, size guide, try-on CTA
│   │   ├── search/             # Filtered catalogue
│   │   ├── stylist/            # Style Quiz and AI agent
│   │   └── try-on/             # VTON studio and comparison slider
│   ├── components/             # UI, product cards, try-on studio, chat
│   ├── lib/
│   │   ├── ai/                 # LangGraph agent, tools, intent router, Groq client
│   │   ├── catalog/            # Supabase product repository
│   │   ├── recommendations/    # Rule and preference-based scoring
│   │   ├── supabase/           # Browser, server, admin helpers
│   │   ├── validations/        # Env and API Zod schemas
│   │   └── vton/               # FASHN adapter, image validation, quota
│   ├── middleware.ts           # Session refresh and route protection
│   └── types/
├── supabase/
│   ├── migrations/
│   └── seed.sql
└── tests/                      # Vitest suites
```

---

## Security Notes

- Server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `CLOUDINARY_API_SECRET`, `UPSTASH_REDIS_REST_TOKEN`, `HF_TOKEN`) never reach client bundles.
- Production AI and try-on endpoints fail closed when rate limiting is unavailable.
- Affiliate links use `rel="noopener noreferrer sponsored"`, and AI-returned product IDs are strictly validated against catalogue records.

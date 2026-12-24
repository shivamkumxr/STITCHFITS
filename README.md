# STITCHFITS

**Style. Stitched Different.**

**Try it on before you click buy.** STITCHFITS is an AI styling platform for curated Indian D2C fashion: get outfit recommendations grounded in the catalogue, preview garments on your own photo, then shop at partner stores.

**[Live app](https://stitchfits.vercel.app)** · [Try-On Studio](https://stitchfits.vercel.app/try-on) · [AI Stylist](https://stitchfits.vercel.app/stylist) · [Curated Looks](https://stitchfits.vercel.app/looks)

<!-- Add a before/after try-on GIF here: ![Virtual try-on demo](public/images/demo.gif) -->

## Why it exists

Online shopping leaves you with two problems: too many options across too many stores, and no idea how a garment will look on you. STITCHFITS puts discovery, styling and virtual try-on in one flow.

## Engineering highlights

- **Grounded AI:** recommendations are validated against catalogue records before they reach the user.
- **Agentic stylist:** a multi-step LangGraph tool-calling agent on Groq, with retry on HTTP 429 and fallback models.
- **Hardened try-on pipeline:** SSRF allowlists, file signature checks, 10 MB streaming limits and atomic quota accounting.
- **Fail-closed by default:** in production, AI and try-on endpoints refuse requests if rate limiting is unavailable.
- **Tested:** 162 Vitest tests across 26 files.

## Features

- **Virtual try-on:** FASHN VTON v1.5 with a before/after slider. 20 successful generations per user per day; failed runs don't count.
- **AI stylist:** a 5-step style quiz, a colour-harmony rules engine and the chat agent.
- **Shopping assistant:** routes each message to one intent (search, sizing, occasion styling, policies), with voice input on supported browsers.
- **Discovery:** filter by gender, category, occasion, colour, size and budget (INR), or browse shoppable looks.
- **Accounts:** email and Google sign-in, wishlist and try-on history.
- **Admin:** product management, AI tagging, user access control and analytics.

## Tech stack

| Layer | Tools |
| :--- | :--- |
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS v4 |
| Backend | Next.js Route Handlers, Server Actions |
| Data & auth | Supabase (PostgreSQL, Auth) |
| AI | Groq (`openai/gpt-oss-120b`), LangGraph |
| Try-on | FASHN VTON v1.5 on Hugging Face Spaces |
| Infra | Cloudinary, Upstash Redis, Vercel |
| Quality | Zod, Vitest, ESLint |

## How try-on works

```text
Photo upload
  → auth + consent + URL security check
  → FASHN VTON v1.5 (Hugging Face Space)
  → verified output download
  → Cloudinary storage + quota update
```

**Privacy:** your photo is processed on a Hugging Face Space, and results are saved to Cloudinary. Consent is required before every submission is accepted.

## Run locally

You need Node.js 20+ and accounts for Supabase, Groq, Cloudinary and Upstash. A Hugging Face token is recommended.

```bash
git clone https://github.com/shivamkumxr/StitchFits.git
cd StitchFits
npm install
cp .env.example .env.local   # add your keys, never commit this file
npm run dev
```

Open http://localhost:3000.

<details>
<summary><b>Environment variables</b></summary>

| Variable | Purpose |
| :--- | :--- |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase client |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only privileged access |
| `GROQ_API_KEY` | LLM calls |
| `NEXT_PUBLIC_GROQ_MODEL` | Optional model override |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Media storage |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Cache, rate limits, quota |
| `HF_TOKEN` | Better try-on queue reliability |
| `VTON_PROVIDER`, `VTON_API_URL`, `VTON_API_KEY` | Optional try-on overrides |

See `.env.example` for the full list.

</details>

<details>
<summary><b>Database setup</b></summary>

For a **new, empty** Supabase project only, run these from `supabase/migrations/` in order:

1. `20260904_stitchfits_init.sql`
2. `20261218_stitchfits_full_schema.sql`
3. `20261219_vton_fashn_updates.sql`

Do not re-run them or `supabase/seed.sql` on an existing database without reviewing them. They can delete or overwrite data.

</details>

<details>
<summary><b>Checks and deployment</b></summary>

```bash
npm run lint
npx tsc --noEmit --incremental false
npm test
npm run build
```

To deploy, import the repo into Vercel, add the environment variables, and add `<your-domain>/auth/callback` to Supabase redirect URLs.

</details>

## Known limitations

- Try-on runs on a free shared GPU, so expect queues, timeouts or quota errors at times.
- If the database catalogue is empty, the app shows built-in sample data.
- Product cards use the tracked affiliate redirect; some other components still link to partners directly.
- A failed admin audit log write returns a warning but does not undo the product change.

## Author

**Shivam Kumar** ([@shivamkumxr](https://github.com/shivamkumxr))

## License

No license has been specified yet. FASHN VTON v1.5 is licensed separately under Apache 2.0.

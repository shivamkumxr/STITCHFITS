# Project Overview: STITCHFITS

## 1. Project Identity

| Attribute | Details |
| :--- | :--- |
| **Project Name** | STITCHFITS |
| **Project Title** | AI-Powered Fashion Discovery, Personal Styling and Virtual Try-On Platform |
| **Project Domain** | Artificial Intelligence, Web Development, Fashion Technology, Recommendation Systems, and Image Processing |
| **Target Users** | Men and Women (Indian D2C and multi-brand apparel shoppers) |
| **Application Model** | Curated fashion discovery, AI-assisted outfit styling, virtual try-on previewing, and affiliate partner commerce redirection |
| **Codebase Version** | `0.1.0` (`package.json`) |

---

## 2. Introduction

Online fashion retail has expanded rapidly across India through multi-brand marketplaces (such as Ajio, Myntra, Amazon Fashion, and Flipkart) as well as independent direct-to-consumer (D2C) labels. While digital catalogues offer extensive variety, shoppers frequently encounter decision fatigue when attempting to assemble cohesive outfits, verify colour and occasion compatibility, align selections with strict budgets, and visualize how a garment might appear on their own body prior to purchase.

**STITCHFITS** ("Style that knows you.") is designed as an AI-powered fashion discovery, personal styling, and virtual try-on platform built on Next.js (App Router), TypeScript, Tailwind CSS, Supabase (PostgreSQL, Authentication, Storage, Row-Level Security), and Groq Large Language Model (LLM) inference (`llama-3.3-70b-versatile`). Rather than operating as a traditional inventory-holding e-commerce storefront with an active direct-checkout flow, the implemented platform functions primarily as a curated fashion discovery and affiliate redirection studio, augmented with an AI Stylist quiz, a conversational support assistant, natural-language search parsing, and a virtual try-on studio pipeline.

---

## 3. Background and Motivation

Modern fashion consumers—particularly young professionals and students shopping across fragmented online marketplaces—face three recurring challenges:

1. **Fragmented Catalogue Discovery:** Shoppers must browse multiple external retail platforms separately and rely on rigid keyword or faceted filters that rarely capture stylistic intent (e.g., *"minimal linen office shirt under ₹2,500"*).
2. **Lack of Coordinated Outfit Guidance:** Most e-commerce portals optimize for single-SKU conversion rather than complete ensemble curation. Determining whether a top, bottom, outerwear piece, and accessory harmonize in colour, silhouette, and occasion remains a manual task.
3. **Fit and Visualization Uncertainty:** Static studio photographs on fashion models do not reflect how an outfit appears on an individual user's body proportions, contributing to hesitation and high product return rates in online apparel commerce.

STITCHFITS addresses these challenges by unifying multi-brand discovery, rule-assisted and LLM-ranked outfit pairing, natural-language support/search, and an image-upload virtual try-on workflow inside a single web interface.

---

## 4. Scope of the Project

### 4.1 Current Implemented Scope (Verified in Repository)
- **Fashion Discovery & Browsing:** Responsive landing page (`/`), trending category tabs, curated multi-piece outfits (`/looks`, `/looks/[id]`), product detail pages (`/product/[id]`), and searchable/filterable catalogue (`/search`) backed by 25 sample products (16 Women, 6 Men, 3 Unisex) and 5 curated looks, with PostgreSQL fallback support for `/api/search` and `/product/[id]`.
- **User Authentication & Account Portal:** Email/password registration and login, Google OAuth integration, SSR cookie-based session refresh, protected route middleware (`/account`, `/try-on`, `/admin`), and member tier/quota tracking via Supabase Auth and `profiles`.
- **AI-Assisted Features (Groq `llama-3.3-70b-versatile`):**
  - **AI Stylist (`/stylist`, `POST /api/stylist`):** 5-question quiz → deterministic budget/gender/occasion filtering → rule-based colour harmony pairing (`color-rules.ts`) → Groq JSON re-ranking constrained strictly to candidate IDs → popularity-based fallback.
  - **Conversational Support Assistant (`SupportAssistantWidget`, `POST /api/assistant`):** Floating chat widget with Web Speech API voice input/output and Groq-powered Q&A (with keyword fallback).
  - **Natural-Language Search Parser (`POST /api/ai-search`):** Backend route parsing natural-language queries into structured JSON filters (presently unlinked from the frontend search UI, which calls `/api/search`).
  - **Admin AI Tag Generation (`POST /api/admin/tags`):** Role-restricted endpoint generating fashion taxonomy tags for `/admin/products/new`.
- **Virtual Try-On Pipeline (`/try-on`, `VirtualTryOnPanel`, `POST /api/try-on`):** Client image upload (JPG/PNG/WEBP, max 10 MB), server-side validation, daily quota enforcement (`vton_usage` trigger), Supabase Storage upload (`try-on-images` bucket), and `try_on_jobs` database queuing. *Crucial distinction:* Actual deep-learning garment warping/synthesis inference is **not** implemented yet; the endpoint returns the original `inputImageUrl` while the UI simulates processing progress.
- **Affiliate Commerce Redirection:** Outbound links (`rel="noopener noreferrer sponsored"`) to Ajio, Myntra, Amazon, and Flipkart (`PlatformBuyButtons`, `LookBuyModal`), with client-side click logging in `localStorage`.

### 4.2 Planned / Proposed Scope (Under Development)
- Multi-step agentic orchestration using **LangGraph** with persistent conversation memory and tool calling.
- Real **Virtual Try-On (VTON) AI inference worker** (e.g., diffusion-based garment transfer model/API) consuming `try_on_jobs` asynchronously and storing synthesized output images.
- Dedicated image preprocessing pipeline (pose estimation, human parsing/segmentation, garment masking).
- Full database-backed product management (CRUD persistence from `/admin/products/new` into PostgreSQL), persistent user wishlists/analytics (`product_events`), and Razorpay Pro tier checkout/webhook fulfillment.

---

## 5. Proposed System Summary

STITCHFITS adopts a **hybrid deterministic + generative architecture**:
- **Deterministic Guardrails:** Database queries, rule-based colour harmony matrices (`COLOR_HARMONY_MAP`), Zod runtime schema validation, and candidate-ID verification ensure that AI outputs remain grounded in real catalogue items and safe input bounds.
- **Generative Intelligence:** Groq's low-latency inference endpoint (`llama-3.3-70b-versatile`) performs semantic ranking, natural-language query structuring, conversational assistance, and tag extraction.
- **Serverless & Managed Backend:** Next.js 15 App Router API routes and Server Actions interface with Supabase PostgreSQL, Supabase Auth, Supabase Storage, and Upstash Redis rate limiting.

---

## 6. Conclusion of Overview

The current STITCHFITS codebase provides a well-structured Next.js + TypeScript + Supabase foundation with working authentication, catalogue browsing, hybrid rule-and-LLM outfit styling, conversational support, and database-backed VTON job queuing. At the same time, a rigorous repository audit reveals clear engineering boundaries—most notably that Virtual Try-On image synthesis, persistent admin product writes, Razorpay payment endpoints, and automated test dependency installation remain incomplete or stubbed. Documenting both verified capabilities and unfinished components accurately establishes an honest, rigorous engineering baseline for the B.Tech dissertation.

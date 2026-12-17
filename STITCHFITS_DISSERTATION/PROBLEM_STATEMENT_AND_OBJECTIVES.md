# Problem Statement, Objectives, and Comparative System Analysis

## 1. Problem Statement

Despite the rapid growth of online fashion marketplaces in India, apparel shoppers face persistent usability and decision-making challenges:

1. **Unstructured Intent vs. Rigid Search:** Users naturally think in terms of occasions, aesthetics, climates, and budgets (e.g., *"breathable linen outfit for an outdoor summer brunch under ₹3,000"*), whereas conventional fashion portals rely heavily on rigid category trees and exact keyword matching.
2. **Absence of Cohesive Outfit Assembly:** Existing marketplaces display isolated garments rather than colour-coordinated, occasion-appropriate head-to-toe ensembles, forcing users to manually cross-check pairings across separate product pages.
3. **Visual Fit Uncertainty:** Static model photographs fail to represent how an outfit looks on a specific customer's body, lowering buyer confidence and contributing to elevated size- and expectation-related returns.
4. **LLM Hallucination Risk in Retail AI:** Naive generative AI fashion assistants frequently invent non-existent product names, fabricate prices, or suggest unavailable items unless strictly constrained by database candidate sets and schema validation.

Therefore, there is a need for an integrated, reliable platform that combines structured multi-brand fashion discovery, deterministic + LLM-guided outfit styling free from catalogue hallucination, conversational assistance, and a scalable virtual try-on workflow.

---

## 2. Project Objectives

The primary objectives of the **STITCHFITS** B.Tech major project are:

1. **To design and implement a responsive web platform** using Next.js, React, TypeScript, and Tailwind CSS supporting men's, women's, and unisex fashion discovery across curated looks and individual garments.
2. **To build secure user authentication and role-based access control (RBAC)** using Supabase Authentication (email/password and Google OAuth), PostgreSQL profiles, and Next.js edge/server middleware.
3. **To develop a hallucination-safe AI Stylist workflow** that combines deterministic rule-based filtering and colour harmony pairing with Groq LLM (`llama-3.3-70b-versatile`) re-ranking and strict Zod schema validation.
4. **To implement multi-signal fashion discovery and recommendation mechanisms**, combining PostgreSQL full-text/trigram search (`search_products`), client-side behavioural scoring, and structured query parsing.
5. **To engineer a quota-managed Virtual Try-On (VTON) job pipeline** supporting user image validation, cloud object storage, tier-based daily credit enforcement (`vton_usage`), and job status tracking (`try_on_jobs`), providing the architectural foundation for asynchronous AI try-on inference.
6. **To integrate affiliate commerce redirection** across major Indian fashion retailers (Ajio, Myntra, Amazon, Flipkart) with sanitized external URL handling and partner attribution.
7. **To evaluate and document proposed architectural extensions**, including LangGraph multi-step agent orchestration and real deep-learning Virtual Try-On inference models.

---

## 3. Existing System

In the current digital fashion ecosystem, users typically rely on:

- **Large Multi-Brand Marketplaces (e.g., Myntra, Ajio, Amazon, Flipkart):** Offer vast inventories and basic attribute filters (price, size, colour, brand) alongside generic collaborative filtering ("Customers also bought").
- **Standalone Brand D2C Websites:** Provide curated brand-specific aesthetics but limit discovery to a single label's catalogue.
- **General-Purpose Conversational AI Tools (e.g., generic chatbots):** Can suggest abstract fashion ideas in text form but are disconnected from live product inventory, real pricing in INR, and verified purchase links.

---

## 4. Limitations of the Existing System

| Limitation Area | Description |
| :--- | :--- |
| **Isolated SKU Browsing** | Users must manually search for matching tops, bottoms, outerwear, and accessories without automated colour-harmony checks. |
| **No Unified Cross-Platform Discovery** | Price and availability comparisons across multiple retailers require opening numerous browser tabs manually. |
| **Generic Search Experience** | Keyword search struggles with conversational intent, occasion context, or combined budget constraints. |
| **Lack of Try-On Previews** | Most Indian apparel portals provide static size charts and model shots without personalized photo-based visualization. |
| **Unconstrained AI Advice** | Generic LLMs lack structured product grounding, producing unactionable or hallucinated garment recommendations. |

---

## 5. Proposed System (STITCHFITS)

STITCHFITS is proposed as a unified AI-assisted fashion styling and discovery platform that bridges multi-brand affiliate commerce with structured personalization:

- **Curated Lookbook & Product Catalogue:** Organizes garments into individual SKUs and complete head-to-toe ensembles (`/looks`), linking each piece directly to verified partner stores.
- **Hybrid AI Stylist:** Executes a three-stage pipeline—(1) deterministic SQL/rule filtering by budget, gender, occasion, and style; (2) deterministic colour-harmony outfit pairing (`COLOR_HARMONY_MAP`); and (3) Groq LLM selection and concise rationale generation constrained strictly to candidate IDs.
- **Conversational Support & Natural-Language Querying:** Embeds a voice-capable support assistant widget and a natural-language search filter parser powered by Groq.
- **Tiered Virtual Try-On Pipeline:** Provides authenticated users with daily try-on quotas (5/day Free, 100/day Pro), secure image upload to Supabase Storage, and prioritized job queuing (`try_on_jobs`) ready for integration with an asynchronous VTON inference worker.

---

## 6. Advantages of the Proposed System

1. **Zero Product Hallucination in Styling:** Every AI Stylist recommendation is cross-checked against the deterministic candidate dictionary before rendering, discarding invalid IDs and falling back cleanly when LLM inference fails or times out.
2. **Coordinated Outfit Purchasing:** Users can view combined ensemble prices and purchase individual pieces across multiple partner platforms from a single modal or detail page.
3. **Graceful Degradation & Resilience:** All AI endpoints (`stylist`, `assistant`, `ai-search`, `admin/tags`) and catalogue queries include deterministic fallbacks when API keys, Redis, or database records are unavailable.
4. **Security-First Architecture:** Enforces Supabase Row-Level Security (RLS), role-checked admin middleware, URL scheme sanitization (`getSafeExternalUrl`, `getSafeRedirectUrl`), and fail-closed production rate limiting via Upstash Redis.
5. **Extensible Modular Foundation:** Clean separation between UI components, validation schemas, deterministic rules, and API routes enables seamless future integration of LangGraph agents and real VTON inference APIs.

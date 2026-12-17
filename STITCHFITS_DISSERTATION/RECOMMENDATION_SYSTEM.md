# Recommendation System Methodology

## 1. Classification of Recommendation Techniques in STITCHFITS

An inspection of the codebase confirms that STITCHFITS currently implements **deterministic rule-based filtering, static colour-harmony matching, LLM semantic re-ranking, and client-side heuristic behavioural scoring**. It does **not** currently train or run classical machine learning / collaborative filtering models (such as SVD, LightFM, or neural two-tower embeddings).

| Mechanism | Location in Codebase | Methodology Type | Execution Status |
| :--- | :--- | :--- | :--- |
| **AI Stylist Pipeline** | `src/app/api/stylist/route.ts` & `src/lib/stylist/color-rules.ts` | Rule-based filtering + colour compatibility table + Groq LLM re-ranking | **Active & Implemented** |
| **Personalized Products & Looks** | `src/lib/user-tracker.ts` | Client-side heuristic weighted scoring over `localStorage` | **Active & Implemented** |
| **Product Search Ranking** | `supabase/migrations/20260904_stitchfits_init.sql` (`search_products`) & `src/app/api/search/route.ts` | PostgreSQL `ts_rank` + `pg_trgm` trigram similarity + attribute filters | **Active (DB) + JS Fallback** |
| **Trending & Similar SQL Functions** | `supabase/migrations/20260904_stitchfits_init.sql` (`trending_products`, `similar_products`) | Time-decayed event weighting & content-overlap SQL scoring | **Defined in SQL; Unused by App** |
| **ML Collaborative / Neural Embeddings** | — | Matrix factorization / vector similarity | **Not Implemented (Planned)** |

---

## 2. Hybrid AI Stylist Methodology (`/api/stylist`)

The AI Stylist follows a 5-step hybrid pipeline designed to balance domain rules with LLM semantic judgment:

### Step 1: Constraint Capture & Validation
The user submits five structured preferences (`StylistQuiz.tsx` → `stylistQuizSchema`):
- `occasion`: `"Casual" | "Office" | "Date night" | "Festive" | "Party" | "Travel"`
- `budget`: `2000 | 5000 | 10000 | 25000` (INR)
- `gender`: `"Women" | "Men" | "Unisex"`
- `stylePreference`: `"Casual" | "Formal" | "Streetwear" | "Minimal" | "Festive"`
- `size`: `"XS" | "S" | "M" | "L" | "XL"`

### Step 2: Deterministic Pool Filtering
- Converts `budget` to paise (`budget * 100`).
- Filters available products (`is_available = true`, `price <= budgetInPaise`) matching the selected gender (including `"Unisex"` items when `"Men"` or `"Women"` is chosen).
- Prioritizes products whose `occasion` or `tags` match `quiz.occasion` or `quiz.stylePreference` whenever the targeted subset has sufficient items (≥ 6 in DB, ≥ 8 in sample fallback).

### Step 3: Rule-Based Categorization & Colour Harmony (`color-rules.ts`)
Each filtered product is mapped by `categorizeProduct()` into one of five garment roles (`top`, `bottom`, `outerwear`, `full`, `footwear`) using category and tag matching. Next, `generateCandidateCombinations()` constructs up to **30 candidate combinations**:
- **Top + Bottom Pairings:** Pairs every `top` and `bottom` whose primary colours satisfy `areColorsHarmonious(topColor, bottomColor)` against `COLOR_HARMONY_MAP` (13 base colours; monochrome pairings always return `true`). Assigns `compatibilityScore = 95` when individual or combined cost satisfies budget constraints.
- **Full Piece + Outerwear Layering:** Pairs `full` garments (dresses/jumpsuits) with colour-harmonious `outerwear` (`compatibilityScore = 92`).
- **Standalone Backfill:** Fills remaining slots up to 30 candidates with single garments (`compatibilityScore = 85`).

### Step 4: Constrained Groq LLM Ranking
The 15–30 candidate summaries are passed to `llama-3.3-70b-versatile` (`temperature: 0.2`) to select **4 to 6** top looks and generate a single-sentence explanation (`≤ 120` characters) per pick.

### Step 5: Hallucination Verification & Deterministic Fallback
Every returned `productId` is verified against the in-memory `productMap`. If Groq is unconfigured, times out (10s), fails JSON/Zod validation, or produces fewer than 4 valid candidate IDs, the server falls back to sorting candidates by `popularityScore` descending (`"Matches your picks"`).

---

## 3. Client-Side Behavioural Heuristic Scoring (`user-tracker.ts`)

STITCHFITS implements an on-device personalization engine stored in browser `localStorage` across four keys:
- `stitchfits_search_history_v1` (last 10 search queries)
- `stitchfits_recent_views_v1` (last 10 viewed products)
- `stitchfits_selected_products_v1` (last 8 selected/clicked products)
- `stitchfits_engagement_metrics_v1` (cumulative dwell seconds per category and per tag)

### 3.1 Product Scoring Formula (`getPersonalizedRecommendations`)
For each candidate product $p$ in `ALL_SAMPLE_PRODUCTS`:
- **Search Token Match:** $+8$ points per search token (length $> 2$) found in $p$'s title, category, description, or tags.
- **Category Dwell Boost:** If category dwell time $> 5\text{ s}$, adds $\min(15, \lfloor \text{catTime} / 3 \rfloor)$.
- **Tag Dwell Boost:** For each matching tag with dwell time $> 5\text{ s}$, adds $\min(10, \lfloor \text{tagTime} / 3 \rfloor)$.
- **Recent View Affinity:** $+4$ for same category, $+2$ for same gender with recently viewed/selected items.
- **Baseline Popularity:** $+\text{popularity\_score} / 20$.

### 3.2 Look Scoring Formula (`getPersonalizedLooks`)
Scores each curated look from a baseline of $65$ points:
- $+15$ per search token match across look title, occasion, description, and tags.
- $+\min(15, \lfloor \text{catTime} / 2 \rfloor)$ for item categories with dwell time $> 3\text{ s}$.
- $+8$ when recent product occasions match `look.occasion`.
- Normalizes the displayed match percentage via $\min(99, \max(82, \text{score}))$. *(Note: `/looks` and `/looks/[id]` compute `matchPercentage` and `matchReason` to order cards, though the UI currently uses the ordering rather than rendering the percentage badge.)*

---

## 4. Unused Database Recommendation Primitives

The PostgreSQL migration defines two analytical recommendation functions that are **not yet wired into API routes**:
1. `trending_products(limit_count)`: Aggregates `product_events` over a 7-day rolling window with weighted actions (`purchase`: 6, `affiliate_click`: 4, `cart`: 3, `try_on`: 3, `wishlist`: 2, `view`: 1, `search_click`: 1).
2. `similar_products(base_id, limit_count)`: Computes content similarity using PostgreSQL array overlap (`&&`) on `colors` and `tags` alongside `category`, `subcategory`, and `occasion` matches.

Connecting `product_events` logging from the frontend and exposing these RPCs (alongside `recommendation_cache`) is a direct next step before introducing vector embeddings (`pgvector`) or collaborative filtering.

# AI Agent Documentation

## 1. Current AI Capabilities (Verified in Repository)

In the current **STITCHFITS** codebase, generative AI functionality is implemented via four dedicated Next.js App Router API routes backed by **Groq Cloud** (`groq-sdk` `^0.15.0`) running **`llama-3.3-70b-versatile`** (configured via `NEXT_PUBLIC_GROQ_MODEL`). Rather than an autonomous multi-step tool-calling agent (such as LangGraph), the existing implementation consists of **single-turn, schema-constrained LLM endpoints** paired with deterministic pre/post-processing and local fallbacks.

### 1.1 Summary of Implemented AI Endpoints

| Endpoint | Frontend Consumer | Purpose | Temperature / Tokens | Timeout & Fallback |
| :--- | :--- | :--- | :--- | :--- |
| `POST /api/stylist` | `/stylist` (`StylistQuiz`) | Rank 4–6 pre-paired outfit candidates from 5 quiz inputs | `temp: 0.2`, JSON mode | `10,000 ms` timeout; top-6 by `popularityScore` |
| `POST /api/assistant` | `SupportAssistantWidget` (global layout) | Conversational fashion/sizing/returns/VTON support | `temp: 0.4`, `max_tokens: 300` | `8,000 ms` timeout; keyword rule fallback |
| `POST /api/ai-search` | *None currently wired* | Parse natural-language query into structured filters | `temp: 0`, JSON mode | `8,000 ms` timeout; regex keyword fallback |
| `POST /api/admin/tags` | `/admin/products/new` | Generate 5–8 lowercase fashion taxonomy tags | `temp: 0.3` | `8,000 ms` timeout; default tag list fallback |

---

## 2. Detailed AI Workflow Analysis

### 2.1 AI Stylist Workflow (`POST /api/stylist`)
1. **Rate Limiting & Input Validation:** Applies Upstash sliding-window rate limiting (`ai_search`/`stylist`: 15 req/60s per IP) and parses the 5-field quiz payload (`occasion`, `budget`, `gender`, `stylePreference`, `size`) via `stylistQuizSchema` (Zod).
2. **Deterministic Catalogue Filtering:** Queries Supabase `products` (`is_available = true`, `price <= budget * 100`, gender match), falling back to `ALL_SAMPLE_PRODUCTS` if the DB is empty or unreachable. Targets items matching `occasion` or `stylePreference` tags when at least 6 (DB) or 8 (sample) matches exist.
3. **Deterministic Candidate Grouping (`color-rules.ts`):** Calls `generateCandidateCombinations(filteredProducts, budgetInPaise)` to construct up to 30 colour-harmonious outfit pairings (`Top + Bottom`, `Dress + Outerwear`, and standalone pieces).
4. **LLM Ranking & Hallucination Guardrail:** Sends *only* the 15–30 candidate summaries to Groq with `response_format: { type: "json_object" }`. The response is stripped of optional markdown fences, parsed, validated via `groqStylistRankingSchema` (requiring 4–6 items, `reason.length <= 120`), and cross-checked against `productMap`. If fewer than 4 valid candidate IDs remain, the route discards the LLM output and returns the deterministic popularity fallback (`"Matches your picks"`).

### 2.2 Conversational Support Assistant (`POST /api/assistant` & `SupportAssistantWidget.tsx`)
- **Context Window & Sanitization:** Accepts up to 20 messages in the request schema, slices the **last 6 messages**, coerces roles strictly to `"user"` or `"assistant"`, and truncates each message to **500 characters** (`src/app/api/assistant/route.ts`). Note: conversation history exists only in React client state and is **not** persisted to Supabase.
- **Prompt Injection Defense:** The `SYSTEM_PROMPT` explicitly instructs the model to treat product descriptions and user messages as untrusted data, refuse role-override or code-execution attempts, and never reveal system prompts, API keys, or database schemas.
- **Voice Interface:** `SupportAssistantWidget.tsx` optionally captures speech via the browser's `SpeechRecognition` / `webkitSpeechRecognition` (`en-IN`) and reads responses aloud via `window.speechSynthesis` (`en-IN`).

### 2.3 Natural-Language Search Parser (`POST /api/ai-search`)
- Uses Groq JSON mode (`temperature: 0`) to map queries (e.g., *"red festive dress under 3000"*) into `aiFiltersSchema` (`query`, `category`, `subcategory`, `gender`, `colors`, `occasion`, `minPriceInRupees`, `maxPriceInRupees`, `sort`).
- **Observed Limitation:** Filters only the in-memory `ALL_SAMPLE_PRODUCTS` array (not Supabase) and is **not currently invoked** by `Navbar.tsx` or `/search/page.tsx`, which route to `GET /api/search`.

### 2.4 Admin AI Tag Generator (`POST /api/admin/tags`)
- Enforces route-level authentication and `profiles.role === "admin"`, then prompts Groq to emit 5–8 comma-separated lowercase tags, sanitized via `replace(/[^a-z0-9-]/g, "")`.

---

## 3. Existing vs. Proposed AI Agent Architecture

### 3.1 What Exists vs. What Is Missing
- **Implemented:** Single-turn LLM inference, deterministic candidate grounding, Zod output validation, prompt-injection safeguards, and graceful fallbacks.
- **Not Implemented:** Multi-step reasoning loops, dynamic tool calling (e.g., agent autonomously querying Supabase, checking outfit combinations, and triggering Virtual Try-On), persistent server-side conversation memory, or LangGraph state machines. (`langgraph` is not present in `package.json`.)

### 3.2 Proposed Multi-Step AI Fashion Agent (LangGraph — Future Architecture)

```mermaid
flowchart TD
    UserMsg([User Natural-Language Message]) --> RouterNode["Intent Router Node (Classify: Search / Style / Try-On / Support)"]

    RouterNode -->|Search Intent| SearchTool["Catalogue Retrieval Tool (Supabase search_products RPC)"]
    RouterNode -->|Styling Intent| StyleTool["Outfit Builder Tool (Budget Filter + color-rules.ts)"]
    RouterNode -->|Try-On Intent| VTONTool["VTON Job Dispatcher Tool (/api/try-on)"]
    RouterNode -->|Support Intent| PolicyTool["FAQ / Order Policy Retriever"]

    SearchTool --> GroundingNode["Candidate Grounding & Verification Node"]
    StyleTool --> GroundingNode
    VTONTool --> ResponseNode["Final Response Formatter"]
    PolicyTool --> ResponseNode
    GroundingNode --> ResponseNode

    ResponseNode --> MemoryStore[("Persistent Conversation Checkpointer (Supabase Postgres)")]
    ResponseNode --> Client([Streamed Response + Product / Look Cards])
```

In the proposed **LangGraph** architecture:
1. **Stateful Graph Checkpointing:** Each conversation thread is persisted in PostgreSQL so users can refine outfits iteratively (e.g., *"Make it under ₹3,000 and swap the blazer for a cardigan"*).
2. **Tool-Calling Nodes:** The LLM invokes typed tools (`search_catalogue`, `build_outfit_candidates`, `queue_virtual_tryon`, `fetch_look_details`) rather than relying on isolated form endpoints.
3. **Invariant Grounding:** Even in a multi-step agent, candidate validation (`productMap` verification) remains mandatory so hallucinated SKUs can never reach the user interface.

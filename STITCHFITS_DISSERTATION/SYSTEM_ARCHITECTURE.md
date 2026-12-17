# System Architecture and Design Diagrams

## 1. Architectural Overview

STITCHFITS follows a **layered, serverless-ready Next.js App Router architecture** separating presentation components, route-level access middleware, stateless API route handlers, deterministic business logic, and managed cloud services (Supabase and Groq).

1. **Presentation Layer (Next.js App Router + Tailwind CSS):** Server and Client Components under `src/app/` and `src/components/` handle discovery, filtering, styling quizzes, lookbooks, product detail views, authentication flows, admin UI, and try-on uploads. Client state persists cart items in Zustand (`localStorage`) and behavioural engagement metrics in `src/lib/user-tracker.ts`.
2. **Edge/Request Guard Layer (`src/middleware.ts`):** Intercepts matched routes to refresh Supabase SSR auth cookies, redirect authenticated users away from `/login` and `/signup`, protect `/account` and `/try-on`, and enforce `profiles.role === 'admin'` on `/admin` and `/api/admin`.
3. **Application & AI Service Layer (`src/app/api/*`, `src/server/actions/*`):**
   - Validates inputs with **Zod**.
   - Enforces IP-based sliding-window rate limits via **Upstash Redis** (`src/lib/rate-limit.ts`).
   - Executes deterministic filtering, colour-harmony pairing (`src/lib/stylist/color-rules.ts`), and catalogue fallback logic (`src/lib/data/sample-products.ts`).
   - Invokes **Groq Cloud** (`llama-3.3-70b-versatile`) with strict timeouts and JSON/output validation.
4. **Data & Storage Layer (Supabase):** Managed PostgreSQL database with Row-Level Security (RLS), `pg_trgm` / `tsvector` full-text search, triggers, and Supabase Storage (`try-on-images` private/signed-URL bucket).
5. **External Affiliate Commerce Layer:** Sanitized outbound links (`rel="noopener noreferrer sponsored"`) redirecting shoppers to Ajio, Myntra, Amazon, and Flipkart.

---

## 2. Overall System Architecture Diagram

```mermaid
flowchart TB
    User["End User / Admin (Web Browser)"]

    subgraph Client["Presentation & Client State (Next.js 15 + React 19)"]
        UI["Pages: /, /search, /looks, /product/id, /stylist, /try-on, /account, /admin"]
        Widget["SupportAssistantWidget (Chat + Web Speech API)"]
        Tracker["user-tracker.ts (localStorage history & scoring)"]
    end

    subgraph NextServer["Next.js Server / API Layer"]
        MW["middleware.ts (Session Refresh & RBAC)"]
        AuthAct["server/actions/auth.ts"]
        APISearch["GET /api/search"]
        APIAiSearch["POST /api/ai-search (unwired from UI)"]
        APIStylist["POST /api/stylist + color-rules.ts"]
        APIAssist["POST /api/assistant"]
        APITryOn["POST /api/try-on"]
        APIAdminTags["POST /api/admin/tags"]
        RateLimit["rate-limit.ts (Upstash Sliding Window)"]
    end

    subgraph Managed["Managed Cloud Services"]
        SupaAuth["Supabase Auth (Email/Password & Google OAuth)"]
        SupaDB[("Supabase PostgreSQL (8 tables, RLS, RPCs)")]
        SupaStore[("Supabase Storage (try-on-images bucket)")]
        Groq["Groq Cloud API (llama-3.3-70b-versatile)"]
        Redis[("Upstash Redis")]
    end

    subgraph Planned["Proposed Future Extensions"]
        VTONWorker["Async VTON Inference Worker + Image Pipeline"]
        LangGraph["LangGraph Multi-Step Agent"]
    end

    Partners["External Affiliate Stores (Ajio, Myntra, Amazon, Flipkart)"]

    User --> UI
    User --> Widget
    UI --> Tracker
    UI --> MW
    Widget --> APIAssist
    MW --> SupaAuth
    MW --> SupaDB

    UI --> AuthAct --> SupaAuth
    UI --> APISearch --> SupaDB
    UI --> APIStylist --> RateLimit
    APIStylist --> SupaDB
    APIStylist --> Groq
    APIAssist --> RateLimit --> Redis
    APIAssist --> Groq
    APIAiSearch --> Groq
    APIAdminTags --> Groq
    UI --> APITryOn --> SupaStore
    APITryOn --> SupaDB

    SupaDB -. "queued try_on_jobs (Proposed)" .-> VTONWorker
    VTONWorker -. "result_image_url (Proposed)" .-> SupaStore
    APIStylist -. "Future Orchestration" .-> LangGraph

    UI -- "rel=sponsored" --> Partners
```

---

## 3. Application Workflow Diagram

```mermaid
flowchart LR
    Start(["Visit StitchFits /"]) --> Browse["Browse Hero, Trending Grid, Curated Looks"]
    Browse --> Choice{User Goal}

    Choice -->|Keyword / Filter| Search["/search -> GET /api/search"]
    Search --> Detail["/product/[id] or /looks/[id]"]

    Choice -->|Guided Outfit| Quiz["/stylist 5-Step Quiz -> POST /api/stylist"]
    Quiz --> Detail

    Choice -->|Help / Sizing| Chat["SupportAssistantWidget -> POST /api/assistant"]

    Choice -->|Photo Preview| AuthCheck{Authenticated?}
    AuthCheck -->|No| Login["/login or /signup"]
    Login --> TryOn["/try-on -> POST /api/try-on"]
    AuthCheck -->|Yes| TryOn

    Detail --> TryOn
    Detail --> Affiliate["Redirect to Ajio / Myntra / Amazon / Flipkart"]
```

---

## 4. Data Flow Diagrams (DFD)

### 4.1 DFD Level 0 (Context Diagram)

```mermaid
flowchart LR
    Shopper(["Shopper (Men / Women)"])
    Admin(["Admin User"])
    System(("0.0 STITCHFITS Platform"))
    GroqAPI(["Groq LLM Service"])
    Supa(["Supabase Auth / DB / Storage"])
    Retailers(["Partner Retail Stores"])

    Shopper -->|"Search queries, quiz inputs, chat messages, portrait photo"| System
    System -->|"Product listings, ranked outfits, assistant replies, try-on preview"| Shopper

    Admin -->|"Product attributes, tag requests"| System
    System -->|"Generated taxonomy tags, catalog overview"| Admin

    System <-->|"Prompts / structured JSON completions"| GroqAPI
    System <-->|"Auth tokens, SQL queries, storage uploads"| Supa
    Shopper -->|"Affiliate click redirection"| Retailers
```

### 4.2 DFD Level 1 (Major Processes and Data Stores)

```mermaid
flowchart TB
    User(["User / Admin"])
    DS_Local[("D1: Browser localStorage")]
    DS_DB[("D2: Supabase PostgreSQL")]
    DS_Store[("D3: Supabase Storage try-on-images")]
    Ext_Groq(["Groq LLM API"])
    Ext_Partner(["Partner Retailers"])

    P1(("1.0 Auth & RBAC"))
    P2(("2.0 Catalogue Search & Discovery"))
    P3(("3.0 AI Stylist & Ranking"))
    P4(("4.0 Support Assistant"))
    P5(("5.0 Virtual Try-On Pipeline"))
    P6(("6.0 Affiliate Redirection & Tracking"))

    User -->|"Credentials / OAuth"| P1
    P1 <-->|"Verify & sync profile"| DS_DB

    User -->|"Filters / query"| P2
    P2 <-->|"Query products / fallback sample"| DS_DB
    P2 -->|"Product & look cards"| User

    User -->|"5 quiz parameters"| P3
    P3 <-->|"Fetch candidate products"| DS_DB
    P3 <-->|"Rank 15-30 combinations"| Ext_Groq
    P3 -->|"4-6 grounded picks"| User

    User -->|"Chat / voice transcript"| P4
    P4 <-->|"Support completion"| Ext_Groq
    P4 -->|"Concise response"| User

    User -->|"Portrait image + productId"| P5
    P5 -->|"Store input photo"| DS_Store
    P5 <-->|"Check vton_usage & queue job"| DS_DB
    P5 -->|"Job ID & preview URL"| User

    User -->|"Click Buy on Partner"| P6
    P6 -->|"Log views, selections, clicks"| DS_Local
    P6 -->|"Open external URL"| Ext_Partner
```

### 4.3 DFD Level 2 (Process 3.0 — AI Stylist Recommendation Flow)

```mermaid
flowchart LR
    Quiz(["Quiz Input: Occasion, Budget, Gender, Style, Size"])
    P3_1(("3.1 Zod Input Validation"))
    P3_2(("3.2 DB / Sample Pool Filter"))
    P3_3(("3.3 Colour Harmony & Grouping"))
    P3_4(("3.4 Groq JSON Ranking"))
    P3_5(("3.5 Candidate ID Verification & Fallback"))
    Out(["4-6 Validated Recommendations"])

    Quiz --> P3_1
    P3_1 -->|Valid| P3_2
    P3_2 -->|"Filtered Products"| P3_3
    P3_3 -->|"15-30 Candidates (color-rules.ts)"| P3_4
    P3_4 -->|"Ranked JSON"| P3_5
    P3_3 -.->|"Fallback if Groq fails/unconfigured"| P3_5
    P3_5 --> Out
```

---

## 5. User Use Case Diagram

```mermaid
flowchart LR
    Guest(["Guest Shopper"])
    Member(["Authenticated Member"])
    Admin(["Admin"])

    subgraph Platform["STITCHFITS System Boundary"]
        UC1(["Browse Home, Catalog & Curated Looks"])
        UC2(["Search & Filter Products"])
        UC3(["Use AI Stylist Quiz"])
        UC4(["Chat with Support Assistant"])
        UC5(["Redirect to Partner Affiliate Stores"])
        UC6(["Sign Up / Login / Google OAuth"])
        UC7(["View Account & Daily VTON Credits"])
        UC8(["Upload Photo & Queue Virtual Try-On"])
        UC9(["View Admin Dashboard & Catalog"])
        UC10(["Generate AI Product Tags"])
    end

    Guest --> UC1
    Guest --> UC2
    Guest --> UC3
    Guest --> UC4
    Guest --> UC5
    Guest --> UC6

    Member --> UC1
    Member --> UC2
    Member --> UC3
    Member --> UC4
    Member --> UC5
    Member --> UC7
    Member --> UC8

    Admin --> UC9
    Admin --> UC10
```

---

## 6. Activity Diagrams

### 6.1 AI Stylist Activity Flow

```mermaid
flowchart TD
    A([Start Quiz on /stylist]) --> B[Select Occasion, Budget, Gender, Style, Size]
    B --> C[Submit POST /api/stylist]
    C --> D{Rate Limit & Zod Valid?}
    D -- No --> E[Return HTTP 400 / 429 / 503 Error]
    D -- Yes --> F[Query Supabase products within budget & gender]
    F --> G{DB Returned >= 1 Product?}
    G -- No --> H[Fallback to ALL_SAMPLE_PRODUCTS]
    G -- Yes --> I[Apply Occasion & Style Tag Targeting]
    H --> I
    I --> J[Generate 15-30 Colour-Harmonious Candidates]
    J --> K{GROQ_API_KEY Valid?}
    K -- No --> L[Select Top 6 by Popularity Score]
    K -- Yes --> M[Call Groq llama-3.3-70b-versatile with 10s Timeout]
    M --> N{Valid JSON & >= 4 Verified IDs?}
    N -- No --> L
    N -- Yes --> O[Hydrate Product Objects from Candidate Map]
    L --> P[Render StylistResults Grid]
    O --> P
    P --> Q([End])
```

### 6.2 Virtual Try-On Activity Flow

```mermaid
flowchart TD
    A([User Opens /try-on or /looks/id]) --> B[Select Look or Garment]
    B --> C[Upload Portrait Photo JPG/PNG/WEBP <= 10MB]
    C --> D[Click Try Now -> POST /api/try-on]
    D --> E{Valid Image Payload & Rate Limit OK?}
    E -- No --> F[Return HTTP 400 / 413 / 429 / 503]
    E -- Yes --> G{Authenticated User?}
    G -- No --> H[Return guest-job ID + inputImageUrl]
    G -- Yes --> I[Count Today's Rows in vton_usage]
    I --> J{Count < Tier Limit Free:5 / Pro:100?}
    J -- No --> K[Return HTTP 429 limitReached=true]
    J -- Yes --> L[Upload Buffer to Supabase Storage try-on-images]
    L --> M[Create 3600s Signed URL]
    M --> N[Insert Row in try_on_jobs status=queued]
    N --> O[Trigger log_vton_usage inserts vton_usage]
    O --> P[Return jobId + inputImageUrl; UI simulates 2.5s delay]
    H --> Q([Display Preview Image])
    P --> Q
```

---

## 7. Sequence Diagrams

### 7.1 AI Stylist Sequence Diagram

```mermaid
sequenceDiagram
    actor U as User
    participant UI as StylistPage (/stylist)
    participant API as POST /api/stylist
    participant RL as Upstash RateLimit
    participant DB as Supabase PostgreSQL
    participant Rules as color-rules.ts
    participant Groq as Groq API (Llama 3.3 70B)

    U->>UI: Submit 5 quiz answers
    UI->>API: POST /api/stylist (JSON)
    API->>RL: checkAiRateLimit(req, "stylist")
    RL-->>API: allowed
    API->>DB: SELECT * FROM products WHERE is_available=true AND price<=budget
    DB-->>API: product rows (or fallback to sample-products.ts)
    API->>Rules: generateCandidateCombinations(products, budgetInPaise)
    Rules-->>API: 15-30 StylistCandidate combinations
    API->>Groq: chat.completions.create (json_object, temp=0.2, 10s timeout)
    Groq-->>API: 4-6 ranked {candidateId, productId, reason}
    API->>API: Verify productIds against candidateMap (Zod + Map lookup)
    API-->>UI: 200 OK { recommendations }
    UI-->>U: Render ranked outfit cards with Try On & Affiliate CTAs
```

### 7.2 Virtual Try-On Current Execution Sequence

```mermaid
sequenceDiagram
    actor U as Authenticated User
    participant Panel as VirtualTryOnPanel.tsx
    participant API as POST /api/try-on
    participant DB as Supabase Postgres
    participant Storage as Supabase Storage

    U->>Panel: Choose portrait file -> FileReader base64
    U->>Panel: Click "Try Now"
    Panel->>API: POST /api/try-on { productId, inputImageUrl }
    API->>API: Validate base64 MIME & <= 10MB
    API->>DB: Count vton_usage >= midnight & read profiles.tier
    DB-->>API: count < limit (5 Free / 100 Pro)
    API->>Storage: upload("{userId}/{timestamp}.{ext}", buffer)
    Storage-->>API: OK
    API->>Storage: createSignedUrl(path, 3600)
    Storage-->>API: signedUrl
    API->>DB: INSERT INTO try_on_jobs (status="queued", input_image_url=signedUrl)
    Note over DB: Trigger on_try_on_created inserts vton_usage
    DB-->>API: job.id
    API-->>Panel: { jobId, status: "processing", resultImageUrl: inputImageUrl }
    Note over Panel: Client waits 2.5s via setTimeout, then renders resultImageUrl
    Panel-->>U: Displays unchanged uploaded photo ("Preview Ready")
```

---

## 8. Security Considerations Implemented

1. **Row-Level Security (RLS):** Enabled across all 8 PostgreSQL tables; users can only read their own `profiles`, `product_events`, `try_on_jobs`, `vton_usage`, `orders`, and `payments`. Only `is_admin(auth.uid())` allows mutations on `products`.
2. **Defense-in-Depth Admin Checks:** Both `src/middleware.ts` and `src/app/api/admin/tags/route.ts` plus `src/app/admin/layout.tsx` independently verify session validity and `profiles.role === "admin"`.
3. **Secret Isolation:** `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`, and `RAZORPAY_*` keys are never prefixed with `NEXT_PUBLIC_` and never sent to client bundles. `src/instrumentation.ts` runs `env.ts` validation on Node server startup, failing fast in live production if required keys are missing or placeholder strings.
4. **Input & URL Sanitization:** Zod validates all API payloads; `getSafeExternalUrl()` restricts outbound links to `http:`/`https:`; `getSafeRedirectUrl()` blocks protocol-relative (`//`), backslash (`\`), and cross-origin open redirects.
5. **Fail-Closed Production Rate Limiting:** `checkAiRateLimit()` enforces 15 requests per 60 seconds per IP via Upstash Redis and returns HTTP `503` in production if Redis is unconfigured or fails.
6. **Upload Validation:** `/api/try-on` enforces a 10 MB binary limit and restricts data URIs strictly to `jpeg`, `jpg`, `png`, and `webp` (blocking SVG XSS vectors).

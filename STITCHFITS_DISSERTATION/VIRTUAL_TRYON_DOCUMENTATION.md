# Virtual Try-On (VTON) Documentation

## 1. Executive Verification Statement

> **CRITICAL IMPLEMENTATION AUDIT:**
> The current **STITCHFITS** codebase implements the **frontend upload studio, server-side image validation, daily tier quota enforcement, Supabase Storage persistence, and `try_on_jobs` database queuing**, but **DOES NOT perform actual AI garment transfer or image synthesis**.
>
> Specifically, in `src/app/api/try-on/route.ts` (lines 186–198), the API inserts a `queued` job for authenticated users and immediately returns `resultImageUrl: inputImageUrl` (the unchanged uploaded photograph). In `src/components/try-on/VirtualTryOnPanel.tsx` (lines 68–80), the client simulates processing for 2.5 seconds (`setTimeout`) and renders the original uploaded photo with a `"Preview Ready"` badge.

Clearly documenting this boundary is essential for academic integrity in the B.Tech dissertation.

---

## 2. Implemented Virtual Try-On Components

### 2.1 User Interface Components
1. **Dedicated Studio Page (`src/app/try-on/page.tsx`):**
   - Protected by `src/middleware.ts` (unauthenticated visitors are redirected to `/login?next=/try-on`).
   - Allows the user to select among the 5 curated looks (`ALL_CURATED_LOOKS`) and passes `look` and `look.items[0].product` to `VirtualTryOnPanel`.
   - *Gap:* Although `StylistResults.tsx` links to `/try-on?productId=<id>`, `TryOnPage` does not read the `productId` search parameter; it always initializes to `ALL_CURATED_LOOKS[0]`.
2. **Embedded Look Studio (`src/app/looks/[id]/page.tsx`):**
   - Mounts `VirtualTryOnPanel` directly inside the look detail page when `?try=true` is passed or when the user clicks `"Try Now"` / `"Expand Studio"`.
3. **Interactive Panel (`src/components/try-on/VirtualTryOnPanel.tsx`):**
   - Accepts `JPG`, `PNG`, and `WEBP` uploads via `<input type="file">`.
   - Generates a local blob preview (`URL.createObjectURL`) and reads the file into a base64 data URI via `FileReader.readAsDataURL`.
   - Manages UI state machine: `idle` → `queued` → `processing` → `done` (or `limit_reached`).

### 2.2 Backend API (`POST /api/try-on` in `src/app/api/try-on/route.ts`)
1. **Rate Limiting:** Calls `checkAiRateLimit(req, "try_on")` (15 requests per 60s per IP via Upstash Redis).
2. **Payload Validation (`tryOnRequestSchema` + `validateInputImage`):**
   - Accepts `productId` (optional string) and `inputImageUrl` (required non-empty string).
   - If `data:` URI: validates strict regex `/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/`, decodes base64 buffer, rejects empty buffers (400) and payloads > **10 MB** (`10 * 1024 * 1024` bytes, HTTP 413). SVG data URIs are explicitly rejected.
   - If remote URL: validates `https:` protocol via `new URL(value)`.
3. **Authenticated Quota & Storage Pipeline:**
   - Queries `vton_usage` count since local midnight (`today.setHours(0, 0, 0, 0)`).
   - Fetches `profiles.tier`: enforces `VTON_LIMITS.FREE = 5` and `VTON_LIMITS.PRO = 100` (HTTP `429`, `{ limitReached: true }`).
   - Uploads base64 buffer to Supabase Storage bucket `try-on-images` at path `{user.id}/{Date.now()}.{ext}` and creates a 3600-second signed URL.
   - Maps valid UUID `productId` values to `try_on_jobs.product_id` (non-UUID sample catalog IDs like `"prod-1"` map to `null` to satisfy foreign-key constraints).
   - Inserts a `try_on_jobs` record with `status: "queued"` and `priority: tier === "pro" ? 1 : 10`.
   - Database trigger `on_try_on_created` automatically logs the usage event in `vton_usage`.
4. **Guest Mode Path:** If `user` is `null` (when calling `/api/try-on` directly without middleware redirect, e.g., from `/looks/[id]`), returns `{ jobId: "guest-job-<timestamp>", status: "done", resultImageUrl: inputImageUrl }`.

---

## 3. Current vs. Proposed Virtual Try-On Workflow

```mermaid
flowchart TB
    subgraph Current["Implemented Pipeline (Verified in Repository)"]
        U1["User Uploads Portrait (JPG/PNG/WEBP <= 10MB)"] --> A1["POST /api/try-on"]
        A1 --> Q1["Check vton_usage Quota (5 Free / 100 Pro)"]
        Q1 --> S1["Upload to Supabase Storage (try-on-images)"]
        S1 --> DB1["Insert try_on_jobs (status='queued', priority=1|10)"]
        DB1 --> T1["Trigger logs vton_usage"]
        A1 --> R1["Immediate Return: resultImageUrl = inputImageUrl"]
        R1 --> UI1["2.5s Client setTimeout -> Renders Original Photo"]
    end

    subgraph Proposed["Proposed Real VTON Inference Pipeline (Planned)"]
        DB1 -. "Job Event / Polling" .-> W1["Async Inference Worker"]
        W1 --> P1["Preprocess: Person Pose Estimation + Human Parsing + Garment Mask"]
        P1 --> M1["Diffusion VTON Model / API (e.g., IDM-VTON / CatVTON)"]
        M1 --> S2["Upload Synthesized Image to Supabase Storage"]
        S2 --> DB2["Update try_on_jobs (status='done', result_image_url)"]
        UI2["Client Polls GET /api/try-on/[jobId]"] --> DB2
        DB2 --> UI3["Display Synthesized Try-On Output + Before/After Slider"]
    end
```

---

## 4. Proposed Image Processing & Asynchronous Inference Design

To upgrade STITCHFITS from a job-queuing prototype to a real Virtual Try-On system, four components are planned:

1. **Garment & User Image Preprocessing:**
   - Validate minimum resolution (e.g., ≥ 512×640 px), aspect ratio normalization (3:4 portrait), EXIF orientation correction, and person presence detection before consuming GPU credits.
   - Extract clean garment reference images from `products.image_urls` (removing cluttered backgrounds via segmentation if required).
2. **Asynchronous Job Dispatch:**
   - Replace the client `setTimeout` simulation with a real `GET /api/try-on/[jobId]` status endpoint (or Supabase Realtime subscription on `try_on_jobs`).
   - Dispatch `queued` jobs ordered by `(priority ASC, created_at ASC)` so Pro tier (`priority = 1`) executes ahead of Free tier (`priority = 10`).
3. **VTON Inference Integration:**
   - Call an external diffusion-based Virtual Try-On API (e.g., IDM-VTON or CatVTON hosted on Replicate, Fal.ai, or Hugging Face Inference Endpoints) or a self-hosted Python PyTorch worker, passing the signed user portrait URL, garment image URL, and garment category (`upper_body`, `lower_body`, or `dresses`).
4. **Error Handling & Credit Rollback:**
   - If inference fails, update `try_on_jobs.status = 'failed'` and `error_message`, and avoid penalizing failed jobs against daily user quotas.

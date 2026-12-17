# STITCHFITS — Website Inspection & Browser QA Report

**Inspection Date:** 2026-12-17  
**Application Under Test:** STITCHFITS (`package.json` version `0.1.0`, Next.js `15.5.28`, React `19.0.0`)  
**Desktop Viewport:** `1440 × 1000` px  
**Mobile Viewport:** `390 × 844` px (`deviceScaleFactor: 2`, `mobile: true`)

---

## 1. Local Application Startup Details

- **Command Executed:** `npm run dev` (`next dev`) run outside the sandbox so the headless Chromium instance could reach the local server.
- **Port Selection:** Port `3000` was already occupied by an existing host process (`PID 14868`), so Next.js automatically bound to **`http://localhost:3001`**.
- **Environment Loading:** Loaded `.env.local`; `src/instrumentation.ts` validated environment configuration at startup and logged:
  `[env] UPSTASH_REDIS_REST_URL/TOKEN not set; rate limiting runs in development bypass mode.`
- **Startup Time:** Ready in `11.2s`.

---

## 2. Pages Successfully Opened & Verified

All public pages and interactive flows below rendered with HTTP `200` and were captured in PNG format:

| Route | Desktop | Mobile | Observed Status |
| :--- | :--- | :--- | :--- |
| `/` | Yes (4 views) | Yes | Rendered Hero carousel, ValuePropStrip, TrendingGrid, Curated Grid, ShopTheLookSection, Stylist CTA, and Footer. |
| `/search` | Yes | — | Rendered 25 sample catalog pieces with category, gender, occasion, and sort filters. |
| `/search?gender=Men` | Yes | Yes | Rendered `9 pieces` (Men + Unisex). |
| `/search?gender=Women` | Yes | Yes | Rendered `19 pieces` (Women + Unisex). *(See Section 4 for transient dev-mode error on first mobile hit.)* |
| `/product/prod-1` | Yes (3 views) | Yes | Rendered gallery, discount badge, INR pricing, OfferStrip, Size Guide modal, partner buy buttons, PincodeEstimator, StylistPillBar, and ProductAccordion. |
| `/looks` | Yes (2 views) | — | Rendered 5 curated outfits, occasion filter tabs, and `LookBuyModal`. |
| `/looks/look-after-dark` | Yes | — | Rendered editorial look breakdown and coordinated pieces stack. |
| `/looks/look-after-dark?try=true` | Yes (4 views) | Yes | Mounted inline `VirtualTryOnPanel` (`Try Now Studio`), uploaded demo portrait (`public/images/hero-model.jpg`), triggered `Try Now`, and captured idle, uploaded, processing, and demo output states. |
| `/login` | Yes | — | Rendered dark editorial two-step email/password + Google OAuth screen. |
| `/signup` | Yes | — | Rendered dark editorial three-step registration + Google OAuth screen. |
| `/stylist` | Yes (2 views) | Yes | Rendered 5-step Style Quiz and generated 6 ranked recommendation cards upon submission. |
| `/cart` | Yes | — | Rendered `Direct Partner Purchasing` informational page. |

---

## 3. Summary of Captured Screenshots

- **Total Screenshots Captured:** **31** PNG files in `STITCHFITS_DISSERTATION/screenshots/`
- **Desktop (`1440 × 1000`):** **25** screenshots across `01_Homepage` through `11_Admin_Dashboard`
- **Mobile (`390 × 844`):** **6** screenshots in `12_Mobile_Responsive/`
- **Cataloging:** Every file is indexed with figure numbers, academic captions, and implementation status in [SCREENSHOT_INDEX.md](file:///c:/Users/kumar/Stitchfits/STITCHFITS_DISSERTATION/SCREENSHOT_INDEX.md).

---

## 4. Errors, Warnings, and Failed Assets Observed

No permanent page crashes occurred on final verification, but four genuine defects/anomalies were observed during browser inspection and in the `next dev` terminal logs:

1. **Broken Upstream Product Image (HTTP 404):**
   - `Hand-Stitched Suede Loafers` (`prod-15` / Men's collection) references `https://images.unsplash.com/photo-1614252369475-531eba835eb6?w=800&q=80`, which returned HTTP `404` from Unsplash (`upstream image response failed ... 404`), leaving a blank cream image box on `/` and `/search?gender=Men` (visible in `03_Mens_Collection/01_mens_collection.png`).
2. **Transient Next.js Dev Server `SyntaxError: Unexpected end of JSON input`:**
   - During initial rapid route compilation in `next dev`, `/product/[id]` logged `Failed to generate static paths for /product/[id]: SyntaxError: Unexpected end of JSON input`, and `/search?gender=Women` briefly returned HTTP `500` with a client Next.js error overlay on the first mobile capture attempt. Re-running `/search?gender=Women` once route compilation finished succeeded cleanly with HTTP `200` and all 19 pieces rendered.
3. **Groq API Runtime Fallback Triggered:**
   - Both `SupportAssistantWidget` (`08_AI_Assistant/01_ai_assistant_chat.png`) and `AI Stylist` (`07_AI_Fashion_Stylist/02_ai_stylist_results.png`) displayed their **built-in fallback responses** (*"Our styling concierge is currently experiencing higher inquiry volume..."* and `"Matches your picks"`), indicating that live Groq completions either timed out or failed authentication/network checks during the local run while the deterministic fallback handled both cleanly without crashing.
4. **Static Analysis Errors (Pre-existing in Repo):**
   - `npx tsc --noEmit` fails on `src/app/api/search/route.ts` exporting `filterAndSortProducts` and missing `vitest` declarations; `npm run lint` fails because `eslint` is not installed in `package.json`.

---

## 5. Features Requiring Authentication (Access Control Verified)

Without an authorized demo user or admin credential, protected routes were verified for proper access enforcement (no authentication was bypassed):

| Protected Route | Unauthenticated Result | Screenshot / Evidence |
| :--- | :--- | :--- |
| `/try-on` | Redirected to `http://localhost:3001/login?next=%2Ftry-on` | `02_Authentication/03_tryon_auth_redirect.png` |
| `/account` | Redirected to `http://localhost:3001/login?next=%2Faccount` | Recorded in `inspection_log.json` |
| `/admin` | Redirected to `http://localhost:3001/login?next=%2Fadmin` | `11_Admin_Dashboard/01_admin_auth_redirect.png` |
| `/admin/products` | Redirected to `http://localhost:3001/login?next=%2Fadmin%2Fproducts` | Recorded in `inspection_log.json` |
| `/admin/products/new` | Redirected to `http://localhost:3001/login?next=%2Fadmin%2Fproducts%2Fnew` | Recorded in `inspection_log.json` |

*(Note: Because no authorized user or admin credentials were provided, `/account`, `/admin`, `/admin/products`, `/admin/products/new`, and the authenticated `/try-on` route could not be opened internally.)*

---

## 6. Simulated or Incomplete Features Observed in Browser

1. **Virtual Try-On Result (`09_Virtual_Try_On/04_virtual_tryon_demo_result.png`):** Clicking `Try Now` on `/looks/look-after-dark?try=true` shows a `2.5 s` simulated progress spinner and displays the **exact unchanged uploaded portrait** (`hero-model.jpg`) labeled `Preview Ready`. No AI garment synthesis occurs.
2. **Offer Codes & Pincode Delivery Estimator (`/product/prod-1`):** Promo codes (`FIRST10`, `STYLE15`, `FLEXI20`) and pincode delivery timelines are client-side UI simulations.
3. **Direct Partner Purchasing (`/cart`):** Confirms there is no active checkout cart; purchases redirect externally.
4. **Natural-Language Search (`POST /api/ai-search`):** Not wired to the navbar or `/search` UI; all frontend searches hit `GET /api/search`.

---

## 7. Desktop (`1440 × 1000`) & Mobile (`390 × 844`) Responsiveness Observations

- **Horizontal Overflow:** `scrollWidth <= innerWidth` across all inspected desktop (`1434`–`1440 px` on `1440 px` viewport) and mobile (`390 px` on `390 px` viewport) captures—**zero horizontal page overflow**.
- **Desktop Layout:** Sticky navbar, 5–6 column product/look grids, and 2-column sticky PDP layout render cleanly without clipping.
- **Mobile Layout (`390 × 844`):**
  - Navbar collapses nav links gracefully and keeps wordmark + search/wishlist/account icons aligned.
  - Product grids adapt cleanly to 2 columns with horizontally scrollable category pills (`no-scrollbar`).
  - `VirtualTryOnPanel` stacks `Your Photo` and `Outfit Preview Result` cleanly in a single column.
  - Minor visual note on mobile: In development mode (`next dev`), Next.js's bottom-left `"N"` dev indicator and the fixed bottom-right `"Ask support"` pill slightly overlap lower card thumbnails or titles near the bottom edge of the `390 × 844` viewport (the `"N"` badge does not appear in production builds).

---

## 8. Environment Variables Audit (Secret Values Never Exposed)

Inspected `.env.local` key statuses:
- **Configured:** `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_GROQ_MODEL`, `GROQ_API_KEY`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_UPLOAD_PRESET`.
- **Placeholder Tokens:** `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`.
- **Empty / Missing:** `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (triggers development bypass in `rate-limit.ts`; would cause HTTP `503` in live production).

---

## 9. Blockers Encountered

1. **Built-in `chrome_devtools` MCP Server Unavailable:** The default Chrome profile did not have remote debugging (`DevToolsActivePort`) active, so automation was executed cleanly using Playwright's cached Chromium binary (`chromium-1255`) via Chrome DevTools Protocol in an isolated temporary profile.
2. **Authenticated User/Admin Pages Not Accessible Without Credentials:** Per inspection rules prohibiting authentication bypass, `/account` and `/admin/*` were verified via their middleware redirects to `/login` rather than logged-in views.
3. **Port 3000 Occupied:** Resolved automatically by Next.js starting on `http://localhost:3001`.

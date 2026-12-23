import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockRpc = vi.fn();
const mockStorageUpload = vi.fn();
const mockCreateSignedUrl = vi.fn();
const mockTryOnInsertSingle = vi.fn();
const mockRateLimitCheck = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    rpc: mockRpc,
    storage: {
      from: () => ({
        upload: mockStorageUpload,
        createSignedUrl: mockCreateSignedUrl,
      }),
    },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: mockProfileSingle,
            }),
          }),
        };
      }
      if (table === "vton_usage") {
        return {
          select: () => ({
            eq: () => ({
              gte: async () => ({ count: 0 }),
            }),
          }),
        };
      }
      if (table === "try_on_jobs") {
        return {
          insert: () => ({
            select: () => ({
              single: mockTryOnInsertSingle,
            }),
          }),
        };
      }
      const productQueryChain = {
        eq: () => productQueryChain,
        in: () => productQueryChain,
        lte: () => productQueryChain,
        order: () => productQueryChain,
        limit: async () => ({ data: [], error: null }),
      };
      return {
        select: () => productQueryChain,
      };
    },
  })),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkAiRateLimit: (...args: Parameters<typeof actual.checkAiRateLimit>) =>
      mockRateLimitCheck(...args),
  };
});

import { GET as searchGet } from "@/app/api/search/route";
import { POST as tryOnPost } from "@/app/api/try-on/route";
import { POST as adminTagsPost } from "@/app/api/admin/tags/route";
import { POST as stylistPost } from "@/app/api/stylist/route";
import { POST as assistantPost } from "@/app/api/assistant/route";
import { POST as aiSearchPost } from "@/app/api/ai-search/route";

describe("API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRateLimitCheck.mockResolvedValue({ success: true, remaining: 14, reset: 0 });
    mockGetUser.mockResolvedValue({ data: { user: null }, error: null });
    mockRpc.mockResolvedValue({ data: null, error: new Error("DB not seeded") });
  });

  describe("GET /api/search", () => {
    it("returns Men's + Unisex products when gender=Men", async () => {
      const req = new NextRequest("http://localhost:3000/api/search?gender=Men");
      const res = await searchGet(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.products.length).toBeGreaterThanOrEqual(5);
      expect(
        body.products.every((p: { gender: string }) => p.gender === "Men" || p.gender === "Unisex")
      ).toBe(true);
    });

    it("rejects non-numeric maxPrice with 400 instead of passing NaN to Postgres", async () => {
      const req = new NextRequest("http://localhost:3000/api/search?maxPrice=invalid");
      const res = await searchGet(req);
      expect(res.status).toBe(400);
    });

    it("filters by occasion and sorts by price_asc even when RPC returns DB rows", async () => {
      mockRpc.mockResolvedValueOnce({
        data: [
          {
            id: "db-1",
            title: "Festive Kurta",
            price: 300000,
            occasion: "Festive",
            gender: "Men",
            tags: [],
            colors: [],
            sizes: [],
            image_urls: [],
            is_available: true,
            is_affiliate: false,
            affiliate_link: null,
            thumbnail_url: null,
            popularity_score: 50,
            stock: 10,
            created_at: "2026-09-01T00:00:00Z",
            updated_at: "2026-09-01T00:00:00Z",
            description: null,
            brand: null,
            category: "Shirts",
            subcategory: null,
            mrp: null,
          },
          {
            id: "db-2",
            title: "Casual Shirt",
            price: 150000,
            occasion: "Casual",
            gender: "Men",
            tags: [],
            colors: [],
            sizes: [],
            image_urls: [],
            is_available: true,
            is_affiliate: false,
            affiliate_link: null,
            thumbnail_url: null,
            popularity_score: 90,
            stock: 10,
            created_at: "2026-09-02T00:00:00Z",
            updated_at: "2026-09-02T00:00:00Z",
            description: null,
            brand: null,
            category: "Shirts",
            subcategory: null,
            mrp: null,
          },
          {
            id: "db-3",
            title: "Festive Jacket",
            price: 200000,
            occasion: "Festive",
            gender: "Unisex",
            tags: [],
            colors: [],
            sizes: [],
            image_urls: [],
            is_available: true,
            is_affiliate: false,
            affiliate_link: null,
            thumbnail_url: null,
            popularity_score: 40,
            stock: 10,
            created_at: "2026-09-03T00:00:00Z",
            updated_at: "2026-09-03T00:00:00Z",
            description: null,
            brand: null,
            category: "Outerwear",
            subcategory: null,
            mrp: null,
          },
        ],
        error: null,
      });

      const req = new NextRequest(
        "http://localhost:3000/api/search?q=shirt&gender=Men&occasion=Festive&sort=price_asc"
      );
      const res = await searchGet(req);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.products.map((p: { id: string }) => p.id)).toEqual(["db-3", "db-1"]);
    });
  });

  describe("POST /api/try-on", () => {
    it("returns 401 when unauthenticated", async () => {
      const req = new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f",
          consentAccepted: true,
        }),
      });
      const res = await tryOnPost(req);
      expect(res.status).toBe(401);
    });

    it("rejects SVG data URIs and invalid URLs", async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } }, error: null });
      const req = new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        }),
      });
      const res = await tryOnPost(req);
      expect(res.status).toBe(400);
    });

    it("rejects when rate limit fails closed", async () => {
      mockRateLimitCheck.mockResolvedValueOnce({
        success: false,
        remaining: 0,
        reset: Date.now() + 30_000,
        reason: "unconfigured",
      });

      const req = new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f",
          consentAccepted: true,
        }),
      });
      const res = await tryOnPost(req);
      expect(res.status).toBe(503);
    });

    it("returns 503 instead of echoing input image when VTON provider is unconfigured", async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } }, error: null });
      mockProfileSingle.mockResolvedValueOnce({ data: { tier: "free" }, error: null });
      delete process.env.VTON_API_URL;
      delete process.env.VTON_API_KEY;

      const req = new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
          consentAccepted: true,
        }),
      });
      const res = await tryOnPost(req);
      expect(res.status).toBe(503);
      const body = await res.json();
      expect(body.resultImageUrl).toBeUndefined();
    });
  });

  describe("POST /api/admin/tags", () => {
    it("returns 401 when unauthenticated", async () => {
      const req = new NextRequest("http://localhost:3000/api/admin/tags", {
        method: "POST",
        body: JSON.stringify({ title: "Linen Shirt" }),
      });
      const res = await adminTagsPost(req);
      expect(res.status).toBe(401);
    });

    it("returns 403 when authenticated as non-admin user", async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } }, error: null });
      mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" }, error: null });

      const req = new NextRequest("http://localhost:3000/api/admin/tags", {
        method: "POST",
        body: JSON.stringify({ title: "Linen Shirt" }),
      });
      const res = await adminTagsPost(req);
      expect(res.status).toBe(403);
    });
  });

  describe("POST /api/stylist, /api/assistant, /api/ai-search", () => {
    it("validates stylist payload with Zod and rejects malformed JSON", async () => {
      const badJsonReq = new NextRequest("http://localhost:3000/api/stylist", {
        method: "POST",
        body: "{bad",
      });
      expect((await stylistPost(badJsonReq)).status).toBe(400);

      const invalidQuizReq = new NextRequest("http://localhost:3000/api/stylist", {
        method: "POST",
        body: JSON.stringify({ occasion: "InvalidOccasion", budget: -1 }),
      });
      expect((await stylistPost(invalidQuizReq)).status).toBe(400);
    });

    it("validates assistant message emptiness", async () => {
      const req = new NextRequest("http://localhost:3000/api/assistant", {
        method: "POST",
        body: JSON.stringify({ messages: [{ role: "user", content: "   " }] }),
      });
      expect((await assistantPost(req)).status).toBe(400);
    });

    it("validates ai-search empty query", async () => {
      const req = new NextRequest("http://localhost:3000/api/ai-search", {
        method: "POST",
        body: JSON.stringify({ query: "   " }),
      });
      expect((await aiSearchPost(req)).status).toBe(400);
    });
  });
});

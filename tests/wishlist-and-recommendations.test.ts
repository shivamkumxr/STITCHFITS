import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockWishlistUpsertSingle = vi.fn();
const mockWishlistDeleteEq2 = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === "wishlists") {
        return {
          upsert: () => ({
            select: () => ({
              single: mockWishlistUpsertSingle,
            }),
          }),
          delete: () => ({
            eq: () => ({
              eq: mockWishlistDeleteEq2,
            }),
          }),
        };
      }
      if (table === "product_events") {
        return { insert: async () => ({ error: null }) };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      };
    },
  })),
}));

import { POST as wishlistPost, DELETE as wishlistDelete } from "@/app/api/wishlist/route";
import { getCatalogRecommendations } from "@/lib/recommendations/engine";

const VALID_PRODUCT_UUID = "00000000-0000-4000-8000-000000000001";

describe("Wishlist & Recommendations Engine", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockWishlistUpsertSingle.mockResolvedValue({
      data: { id: "wl-1", product_id: VALID_PRODUCT_UUID },
      error: null,
    });
    mockWishlistDeleteEq2.mockResolvedValue({ error: null });
  });

  it("requires auth on wishlist POST and persists valid product UUID", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const unauthRes = await wishlistPost(
      new NextRequest("http://localhost:3000/api/wishlist", {
        method: "POST",
        body: JSON.stringify({ productId: VALID_PRODUCT_UUID }),
      })
    );
    expect(unauthRes.status).toBe(401);

    const authRes = await wishlistPost(
      new NextRequest("http://localhost:3000/api/wishlist", {
        method: "POST",
        body: JSON.stringify({ productId: VALID_PRODUCT_UUID }),
      })
    );
    expect(authRes.status).toBe(201);

    const delRes = await wishlistDelete(
      new NextRequest(
        `http://localhost:3000/api/wishlist?productId=${VALID_PRODUCT_UUID}`,
        { method: "DELETE" }
      )
    );
    expect(delRes.status).toBe(200);
  });

  it("returns rule-and-preference scored recommendations without claiming trained ML", async () => {
    const bundle = await getCatalogRecommendations({ limit: 6 });
    expect(bundle.strategy).toBe("rule_and_preference_scoring");
    expect(bundle.products.length).toBe(6);
  });
});

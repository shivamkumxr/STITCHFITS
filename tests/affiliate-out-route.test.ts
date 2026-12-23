import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockCheckAiRateLimit = vi.fn();
const mockGetUser = vi.fn();
const mockProductMaybeSingle = vi.fn();
const mockAdminEventInsert = vi.fn();
const mockCreateAdminClient = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  checkAiRateLimit: (...args: unknown[]) => mockCheckAiRateLimit(...args),
  createRateLimitErrorResponse: (res: { reset: number }, message: string) =>
    new Response(JSON.stringify({ error: message, reset: res.reset }), { status: 429 }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === "products") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: mockProductMaybeSingle,
        };
        return chain;
      }
      return {};
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    mockCreateAdminClient();
    return {
      from: (table: string) => {
        if (table === "product_events") {
          return { insert: mockAdminEventInsert };
        }
        return {};
      },
    };
  },
}));

import { GET as affiliateOutGet } from "@/app/api/out/[productId]/route";

const PRODUCT_UUID = "00000000-0000-4000-8000-000000000001";
const USER_UUID = "22222222-2222-4222-8222-222222222222";

function makeReq(url: string, authenticated = false): NextRequest {
  const headers: Record<string, string> = {};
  if (authenticated) {
    headers.cookie = "sb-test-auth-token=fake-token";
  }
  return new NextRequest(url, { method: "GET", headers });
}

describe("Task 6: Secure Affiliate Click Tracking (GET /api/out/[productId])", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckAiRateLimit.mockResolvedValue({ success: true, remaining: 59, reset: 0 });
    mockGetUser.mockResolvedValue({ data: { user: null } });
    mockAdminEventInsert.mockResolvedValue({ error: null });
    mockProductMaybeSingle.mockResolvedValue({
      data: {
        id: PRODUCT_UUID,
        slug: "prod-1",
        is_available: true,
        is_active: true,
        is_affiliate: true,
        affiliate_link: "https://www.ajio.com/default-item",
        platforms: [
          { platform: "ajio", affiliateUrl: "https://www.ajio.com/item-1" },
          { platform: "myntra", affiliateUrl: "https://www.myntra.com/item-1" },
        ],
      },
      error: null,
    });
  });

  it("redirects (302) to verified DB platform URL, records affiliate_click via service role, and sets privacy headers", async () => {
    const res = await affiliateOutGet(
      makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}?platform=myntra`),
      { params: Promise.resolve({ productId: PRODUCT_UUID }) }
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://www.myntra.com/item-1");
    expect(res.headers.get("cache-control")).toBe("no-store, max-age=0");
    expect(res.headers.get("referrer-policy")).toBe("no-referrer");
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(mockCreateAdminClient).toHaveBeenCalledTimes(1);
    expect(mockAdminEventInsert).toHaveBeenCalledWith({
      user_id: null,
      session_id: "out:myntra",
      product_id: PRODUCT_UUID,
      event_type: "affiliate_click",
    });
  });

  it("attaches authenticated user_id from session cookie when available", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: USER_UUID } } });

    const res = await affiliateOutGet(
      makeReq(`http://localhost:3000/api/out/prod-1?platform=ajio`, true),
      { params: Promise.resolve({ productId: "prod-1" }) }
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://www.ajio.com/item-1");
    expect(mockAdminEventInsert).toHaveBeenCalledWith({
      user_id: USER_UUID,
      session_id: null,
      product_id: PRODUCT_UUID,
      event_type: "affiliate_click",
    });
  });

  it("ignores attacker-supplied URL/redirect query parameters (no open redirect)", async () => {
    const res = await affiliateOutGet(
      makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}?url=https://evil.example&next=https://evil.example`),
      { params: Promise.resolve({ productId: PRODUCT_UUID }) }
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://www.ajio.com/item-1");
  });

  it("rejects inactive, unavailable, or non-affiliate DB products with 404 and records no event", async () => {
    for (const override of [
      { is_active: false },
      { is_available: false },
      { is_affiliate: false },
    ]) {
      mockProductMaybeSingle.mockResolvedValueOnce({
        data: {
          id: PRODUCT_UUID,
          slug: "prod-1",
          is_available: true,
          is_active: true,
          is_affiliate: true,
          affiliate_link: "https://www.ajio.com/item-1",
          platforms: [],
          ...override,
        },
        error: null,
      });

      const res = await affiliateOutGet(
        makeReq("http://localhost:3000/api/out/prod-1"),
        { params: Promise.resolve({ productId: "prod-1" }) }
      );
      expect(res.status).toBe(404);
    }
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
  });

  it("rejects unsafe affiliate URL schemes stored in DB (e.g., javascript:)", async () => {
    mockProductMaybeSingle.mockResolvedValueOnce({
      data: {
        id: PRODUCT_UUID,
        slug: "prod-1",
        is_available: true,
        is_active: true,
        is_affiliate: true,
        affiliate_link: "javascript:alert(1)",
        platforms: [{ platform: "bad", affiliateUrl: "javascript:alert(1)" }],
      },
      error: null,
    });

    const res = await affiliateOutGet(
      makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}`),
      { params: Promise.resolve({ productId: PRODUCT_UUID }) }
    );
    expect(res.status).toBe(404);
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
  });

  it("validates productId, platform format, and enforces rate limiting", async () => {
    expect(
      (
        await affiliateOutGet(makeReq("http://localhost:3000/api/out/bad%20id!"), {
          params: Promise.resolve({ productId: "bad id!" }),
        })
      ).status
    ).toBe(400);

    expect(
      (
        await affiliateOutGet(
          makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}?platform=https://evil`),
          { params: Promise.resolve({ productId: PRODUCT_UUID }) }
        )
      ).status
    ).toBe(400);

    mockCheckAiRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, reset: 12345 });
    expect(
      (
        await affiliateOutGet(makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}`), {
          params: Promise.resolve({ productId: PRODUCT_UUID }),
        })
      ).status
    ).toBe(429);
  });

  it("redirects safely for static sample products when DB has no row, without inserting events", async () => {
    mockProductMaybeSingle.mockResolvedValueOnce({ data: null, error: null });

    const res = await affiliateOutGet(
      makeReq("http://localhost:3000/api/out/prod-1?platform=myntra"),
      { params: Promise.resolve({ productId: "prod-1" }) }
    );

    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toContain("https://www.myntra.com/");
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
  });

  it("returns 404 for unknown product IDs and still redirects if event logging fails", async () => {
    mockProductMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    expect(
      (
        await affiliateOutGet(makeReq("http://localhost:3000/api/out/does-not-exist"), {
          params: Promise.resolve({ productId: "does-not-exist" }),
        })
      ).status
    ).toBe(404);

    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    mockAdminEventInsert.mockResolvedValueOnce({
      error: { code: "23503", message: "db error" },
    });
    const res = await affiliateOutGet(
      makeReq(`http://localhost:3000/api/out/${PRODUCT_UUID}`),
      { params: Promise.resolve({ productId: PRODUCT_UUID }) }
    );
    expect(res.status).toBe(302);
    expect(res.headers.get("location")).toBe("https://www.ajio.com/item-1");
    expect(warnSpy).toHaveBeenCalledTimes(1);
    warnSpy.mockRestore();
  });
});

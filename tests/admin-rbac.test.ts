import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockProductInsertSingle = vi.fn();
const mockProductUpdateSingle = vi.fn();
const mockAuditInsert = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: mockProfileSingle,
            }),
            order: () => ({
              limit: async () => ({ data: [], error: null }),
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                single: async () => ({
                  data: { id: "user-2", role: "admin", tier: "pro" },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === "products") {
        return {
          insert: () => ({
            select: () => ({
              single: mockProductInsertSingle,
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                single: mockProductUpdateSingle,
              }),
            }),
          }),
          select: () => ({
            order: () => ({
              range: async () => ({ data: [], count: 0, error: null }),
            }),
          }),
        };
      }
      if (table === "audit_logs") {
        return { insert: mockAuditInsert };
      }
      return {
        select: () => ({
          eq: async () => ({ data: [], count: 0 }),
          gte: async () => ({ count: 0 }),
        }),
      };
    },
  })),
}));

vi.mock("@/lib/cache", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(2),
}));

import { GET as adminProductsGet, POST as adminProductsPost } from "@/app/api/admin/products/route";
import { DELETE as adminProductDelete } from "@/app/api/admin/products/[id]/route";
import { GET as adminUsersGet } from "@/app/api/admin/users/route";

const VALID_PRODUCT_UUID = "00000000-0000-4000-8000-000000000001";

describe("Admin RBAC & CRUD endpoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditInsert.mockResolvedValue({ error: null });
  });

  it("blocks unauthenticated and non-admin requests across admin routes", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    expect(
      (await adminProductsGet(new NextRequest("http://localhost:3000/api/admin/products"))).status
    ).toBe(401);

    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" } });
    expect((await adminUsersGet()).status).toBe(403);
  });

  it("creates product, logs audit entry, and soft-deactivates for admin", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: "admin-1" } } });
    mockProfileSingle.mockResolvedValue({ data: { role: "admin" } });

    mockProductInsertSingle.mockResolvedValueOnce({
      data: {
        id: VALID_PRODUCT_UUID,
        slug: "test-shirt",
        title: "Test Linen Shirt",
        brand: "StitchFits",
        gender: "Men",
        category: "Shirts",
        occasion: "Casual",
        price: 249000,
        stock: 10,
        is_available: true,
        is_active: true,
        is_affiliate: true,
        image_urls: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c"],
      },
      error: null,
    });

    const createReq = new NextRequest("http://localhost:3000/api/admin/products", {
      method: "POST",
      body: JSON.stringify({
        title: "Test Linen Shirt",
        brand: "StitchFits",
        gender: "Men",
        category: "Shirts",
        occasion: "Casual",
        priceInRupees: 2490,
        stock: 10,
        imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c",
      }),
    });

    const createRes = await adminProductsPost(createReq);
    expect(createRes.status).toBe(201);
    expect(mockAuditInsert).toHaveBeenCalledTimes(1);

    mockProductUpdateSingle.mockResolvedValueOnce({
      data: { id: VALID_PRODUCT_UUID },
      error: null,
    });

    const delRes = await adminProductDelete(
      new NextRequest(`http://localhost:3000/api/admin/products/${VALID_PRODUCT_UUID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: VALID_PRODUCT_UUID }) }
    );
    expect(delRes.status).toBe(200);
    expect(mockAuditInsert).toHaveBeenCalledTimes(2);
  });
});

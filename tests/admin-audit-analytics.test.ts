import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockProductInsertSingle = vi.fn();
const mockProductUpdateSingle = vi.fn();
const mockAuditInsert = vi.fn();
const mockAdminTryOnSelect = vi.fn();
const mockCreateAdminClient = vi.fn();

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
          select: () => {
            const res = { data: [], count: 0, error: null };
            const chain = {
              eq: () => chain,
              then: (resolve: (v: unknown) => unknown) => resolve(res),
            };
            return chain;
          },
        };
      }
      if (table === "audit_logs") {
        return { insert: mockAuditInsert };
      }
      return {
        select: () => {
          const chain = {
            eq: () => chain,
            gte: async () => ({ count: 4, error: null }),
          };
          return chain;
        },
      };
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => {
    mockCreateAdminClient();
    return {
      from: (table: string) => {
        if (table === "try_on_jobs") {
          return {
            select: (cols: string, opts: unknown) => {
              mockAdminTryOnSelect(cols, opts);
              const chain = {
                eq: async () => ({ count: 7, error: null }),
                then: (resolve: (v: unknown) => unknown) =>
                  resolve({ count: 12, error: null }),
              };
              return chain;
            },
          };
        }
        return {};
      },
    };
  },
}));

vi.mock("@/lib/cache", () => ({
  invalidateCatalogCache: vi.fn().mockResolvedValue(1),
}));

import { POST as adminProductsPost } from "@/app/api/admin/products/route";
import {
  PATCH as adminProductPatch,
  DELETE as adminProductDelete,
} from "@/app/api/admin/products/[id]/route";
import { GET as adminAnalyticsGet } from "@/app/api/admin/analytics/route";

const PRODUCT_UUID = "00000000-0000-4000-8000-000000000001";

describe("Task 12: Admin Audit Logging & Aggregate VTON Analytics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: { id: "admin-1" } }, error: null });
    mockProfileSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    mockAuditInsert.mockResolvedValue({ error: null });
    mockProductInsertSingle.mockResolvedValue({
      data: {
        id: PRODUCT_UUID,
        slug: "test-shirt",
        title: "Test Shirt",
        brand: "StitchFits",
        gender: "Men",
        category: "Shirts",
        occasion: "Casual",
        price: 249000,
        stock: 10,
        is_available: true,
        is_active: true,
        image_urls: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c"],
      },
      error: null,
    });
    mockProductUpdateSingle.mockResolvedValue({
      data: {
        id: PRODUCT_UUID,
        slug: "test-shirt",
        title: "Updated Shirt",
        price: 249000,
        stock: 8,
        is_available: true,
        is_active: true,
        image_urls: ["https://images.unsplash.com/photo-1596755094514-f87e34085b2c"],
      },
      error: null,
    });
  });

  it("reports auditLogged=false and logs error safely when audit_logs insert fails on create", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockAuditInsert.mockResolvedValueOnce({
      error: { code: "42501", message: "permission denied for audit_logs" },
    });

    const res = await adminProductsPost(
      new NextRequest("http://localhost:3000/api/admin/products", {
        method: "POST",
        body: JSON.stringify({
          title: "Test Shirt",
          brand: "StitchFits",
          gender: "Men",
          category: "Shirts",
          occasion: "Casual",
          priceInRupees: 2490,
          stock: 10,
          imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c",
        }),
      })
    );

    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json.auditLogged).toBe(false);
    expect(json.auditWarning).toContain("audit log");
    expect(errSpy).toHaveBeenCalledWith(
      "[admin/products] Audit log insert failed:",
      expect.objectContaining({ action: "product.create", code: "42501" })
    );
    errSpy.mockRestore();
  });

  it("handles empty PATCH payloads (400) and reports audit failures on PATCH and DELETE", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const emptyRes = await adminProductPatch(
      new NextRequest(`http://localhost:3000/api/admin/products/${PRODUCT_UUID}`, {
        method: "PATCH",
        body: JSON.stringify({}),
      }),
      { params: Promise.resolve({ id: PRODUCT_UUID }) }
    );
    expect(emptyRes.status).toBe(400);

    mockAuditInsert.mockResolvedValueOnce({ error: { code: "23502", message: "audit fail" } });
    const patchRes = await adminProductPatch(
      new NextRequest(`http://localhost:3000/api/admin/products/${PRODUCT_UUID}`, {
        method: "PATCH",
        body: JSON.stringify({ title: "Updated Shirt" }),
      }),
      { params: Promise.resolve({ id: PRODUCT_UUID }) }
    );
    expect(patchRes.status).toBe(200);
    expect((await patchRes.json()).auditLogged).toBe(false);

    mockAuditInsert.mockResolvedValueOnce({ error: { code: "23502", message: "audit fail" } });
    const delRes = await adminProductDelete(
      new NextRequest(`http://localhost:3000/api/admin/products/${PRODUCT_UUID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: PRODUCT_UUID }) }
    );
    expect(delRes.status).toBe(200);
    expect((await delRes.json()).auditLogged).toBe(false);
    expect(errSpy).toHaveBeenCalledTimes(2);
    errSpy.mockRestore();
  });

  it("blocks unauthenticated and non-admin callers from analytics before touching service-role client", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    expect((await adminAnalyticsGet()).status).toBe(401);

    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" }, error: null });
    expect((await adminAnalyticsGet()).status).toBe(403);

    expect(mockCreateAdminClient).not.toHaveBeenCalled();
  });

  it("returns aggregate HEAD count-only VTON metrics for verified admins without reading row data", async () => {
    const res = await adminAnalyticsGet();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({
      vtonTotal: 12,
      vtonCompleted: 7,
      vtonMetricsAvailable: true,
    });
    expect(mockCreateAdminClient).toHaveBeenCalledTimes(1);
    for (const [cols, opts] of mockAdminTryOnSelect.mock.calls) {
      expect(cols).toBe("id");
      expect(opts).toEqual({ count: "exact", head: true });
    }
  });
});

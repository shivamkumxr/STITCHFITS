import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockCheckAiRateLimit = vi.fn();
const mockGetUser = vi.fn();
const mockProductMaybeSingle = vi.fn();
const mockClientEventInsert = vi.fn();
const mockAdminEventInsert = vi.fn();
const mockProfileSingle = vi.fn();
const mockRpc = vi.fn();
const mockCreateAdminClient = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  checkAiRateLimit: (...args: unknown[]) => mockCheckAiRateLimit(...args),
  createRateLimitErrorResponse: (res: { reset: number }, message: string) =>
    new Response(JSON.stringify({ error: message, reset: res.reset }), { status: 429 }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: (table: string) => {
      if (table === "products") {
        const chain = {
          select: () => chain,
          eq: () => chain,
          maybeSingle: mockProductMaybeSingle,
        };
        return chain;
      }
      if (table === "product_events") {
        return { insert: mockClientEventInsert };
      }
      if (table === "profiles") {
        return {
          select: () => ({
            eq: () => ({
              single: mockProfileSingle,
            }),
          }),
        };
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

import { POST as eventsPost } from "@/app/api/events/route";
import { PATCH as adminUsersPatch } from "@/app/api/admin/users/route";

const PRODUCT_UUID = "00000000-0000-4000-8000-000000000001";
const ADMIN_UUID = "11111111-1111-4111-8111-111111111111";
const TARGET_USER_UUID = "22222222-2222-4222-8222-222222222222";

function makeEventsReq(body: unknown, authenticated = false): NextRequest {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (authenticated) {
    headers.cookie = "sb-test-auth-token=fake-token";
  }
  return new NextRequest("http://localhost:3000/api/events", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

function makeAdminPatchReq(body: unknown): NextRequest {
  return new NextRequest("http://localhost:3000/api/admin/users", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("Task 5 Security Remediation: POST /api/events", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCheckAiRateLimit.mockResolvedValue({ success: true, remaining: 59, reset: 0 });
    mockGetUser.mockResolvedValue({ data: { user: null } });
    mockProductMaybeSingle.mockResolvedValue({ data: { id: PRODUCT_UUID }, error: null });
    mockClientEventInsert.mockResolvedValue({ error: null });
    mockAdminEventInsert.mockResolvedValue({ error: null });
  });

  it("rejects anonymous privileged event submissions (purchase, try_on, affiliate_click) with 403", async () => {
    for (const eventType of ["purchase", "try_on", "affiliate_click"]) {
      const res = await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType }, false));
      expect(res.status).toBe(403);
    }
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
    expect(mockClientEventInsert).not.toHaveBeenCalled();
  });

  it("rejects authenticated forged privileged events with 403", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: TARGET_USER_UUID } } });

    for (const eventType of ["purchase", "try_on", "affiliate_click"]) {
      const res = await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType }, true));
      expect(res.status).toBe(403);
    }
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
    expect(mockClientEventInsert).not.toHaveBeenCalled();
  });

  it("rejects anonymous cart and wishlist events with 401", async () => {
    for (const eventType of ["cart", "wishlist"]) {
      const res = await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType }, false));
      expect(res.status).toBe(401);
    }
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
  });

  it("allows authenticated legitimate view, cart, wishlist, and search_click events via user JWT client", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: TARGET_USER_UUID } } });

    for (const eventType of ["view", "cart", "wishlist", "search_click"]) {
      const res = await eventsPost(
        makeEventsReq({ productId: PRODUCT_UUID, eventType, sessionId: "sess_123" }, true)
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ recorded: true });
    }
    expect(mockClientEventInsert).toHaveBeenCalledTimes(4);
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
  });

  it("allows anonymous view and search_click events for visible products with user_id=null", async () => {
    const res = await eventsPost(
      makeEventsReq({ productId: PRODUCT_UUID, eventType: "view", sessionId: "anon-abc" }, false)
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ recorded: true });
    expect(mockAdminEventInsert).toHaveBeenCalledWith({
      user_id: null,
      session_id: "anon-abc",
      product_id: PRODUCT_UUID,
      event_type: "view",
    });
  });

  it("rejects invalid event payloads with 400 and enforces rate limiting with 429", async () => {
    expect(
      (await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType: "forged" }))).status
    ).toBe(400);
    expect(
      (await eventsPost(makeEventsReq({ productId: "", eventType: "view" }))).status
    ).toBe(400);
    expect(
      (await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType: "view", sessionId: "bad session!!" }))).status
    ).toBe(400);
    expect(
      (await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType: "view", extra: true }))).status
    ).toBe(400);

    mockCheckAiRateLimit.mockResolvedValueOnce({ success: false, remaining: 0, reset: 12345 });
    expect(
      (await eventsPost(makeEventsReq({ productId: PRODUCT_UUID, eventType: "view" }))).status
    ).toBe(429);
  });

  it("does not record events for missing or inactive products", async () => {
    mockProductMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const res = await eventsPost(makeEventsReq({ productId: "prod-missing", eventType: "view" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ recorded: false, reason: "product_not_in_db" });
    expect(mockAdminEventInsert).not.toHaveBeenCalled();
    expect(mockClientEventInsert).not.toHaveBeenCalled();
  });
});

describe("Task 5 Security Remediation: PATCH /api/admin/users", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("rejects unauthenticated (401) and non-admin (403) callers without calling RPC", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, role: "admin" }))).status
    ).toBe(401);

    mockGetUser.mockResolvedValueOnce({ data: { user: { id: TARGET_USER_UUID } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" }, error: null });
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, tier: "pro" }))).status
    ).toBe(403);
    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockCreateAdminClient).not.toHaveBeenCalled();
  });

  it("updates user via public.admin_update_user_access RPC and never uses service-role client", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: ADMIN_UUID } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "admin" }, error: null });
    mockRpc.mockResolvedValueOnce({
      data: {
        id: TARGET_USER_UUID,
        email: "user@example.com",
        full_name: "Demo User",
        role: "admin",
        tier: "pro",
        razorpay_customer_id: "should_not_leak",
      },
      error: null,
    });

    const res = await adminUsersPatch(
      makeAdminPatchReq({ userId: TARGET_USER_UUID, role: "admin", tier: "pro" })
    );
    expect(res.status).toBe(200);
    expect(mockRpc).toHaveBeenCalledWith("admin_update_user_access", {
      target_user: TARGET_USER_UUID,
      new_role: "admin",
      new_tier: "pro",
    });
    expect(mockCreateAdminClient).not.toHaveBeenCalled();
    const json = await res.json();
    expect(json.user).toEqual({
      id: TARGET_USER_UUID,
      email: "user@example.com",
      full_name: "Demo User",
      role: "admin",
      tier: "pro",
    });
    expect(json.user).not.toHaveProperty("razorpay_customer_id");
  });

  it("blocks admin self-demotion / self-role changes with 400 before RPC", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: ADMIN_UUID } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "admin" }, error: null });

    const res = await adminUsersPatch(makeAdminPatchReq({ userId: ADMIN_UUID, role: "user" }));
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: "Admins cannot change their own role" });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("maps RPC errors (42501, not found, self-role, audit rollback failure) safely", async () => {
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockGetUser.mockResolvedValue({ data: { user: { id: ADMIN_UUID } } });
    mockProfileSingle.mockResolvedValue({ data: { role: "admin" }, error: null });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "Admin only" },
    });
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, role: "admin" }))).status
    ).toBe(403);

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "User not found" },
    });
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, tier: "pro" }))).status
    ).toBe(404);

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "P0001", message: "Admins cannot change their own role" },
    });
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, role: "user" }))).status
    ).toBe(400);

    // Simulates atomic audit_logs insert failure rolling back the RPC transaction
    mockRpc.mockResolvedValueOnce({
      data: null,
      error: { code: "23502", message: "null value in column action of relation audit_logs" },
    });
    const auditFailRes = await adminUsersPatch(
      makeAdminPatchReq({ userId: TARGET_USER_UUID, tier: "pro" })
    );
    expect(auditFailRes.status).toBe(500);
    const auditFailBody = await auditFailRes.json();
    expect(auditFailBody).toEqual({ error: "Failed to update user" });
    expect(JSON.stringify(auditFailBody)).not.toContain("audit_logs");
    expect(errorSpy).toHaveBeenCalledTimes(1);
    errorSpy.mockRestore();
  });

  it("rejects empty updates, invalid role/tier values, and unexpected fields with 400", async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: ADMIN_UUID } } });
    mockProfileSingle.mockResolvedValue({ data: { role: "admin" }, error: null });

    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID }))).status
    ).toBe(400);
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, role: "superadmin" }))).status
    ).toBe(400);
    expect(
      (await adminUsersPatch(makeAdminPatchReq({ userId: TARGET_USER_UUID, tier: "pro", extra: 1 }))).status
    ).toBe(400);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

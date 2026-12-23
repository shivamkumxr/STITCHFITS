import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockUserTryOnInsert = vi.fn();
const mockUserTryOnInsertSingle = vi.fn();
const mockUserTryOnSelectMaybeSingle = vi.fn();
const mockUserTryOnUpdate = vi.fn();
const mockTryOnDeleteEq = vi.fn();
const mockAdminTryOnUpdate = vi.fn();
const mockAdminTryOnUpdateResult = vi.fn();
const mockAdminTryOnReread = vi.fn();
const mockAdminProductEventInsert = vi.fn();
const mockSubmitVtonJob = vi.fn();
const mockPollVtonJob = vi.fn();
const mockUploadToCloudinary = vi.fn();
const mockDeleteCloudinary = vi.fn();
const mockIncrementUsage = vi.fn();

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
      if (table === "vton_usage") {
        return {
          select: () => ({
            eq: () => ({
              gte: async () => ({ count: 0, error: null }),
            }),
          }),
        };
      }
      if (table === "products") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
        };
      }
      if (table === "try_on_jobs") {
        return {
          insert: (payload: unknown) => {
            mockUserTryOnInsert(payload);
            return {
              select: () => ({
                single: mockUserTryOnInsertSingle,
              }),
            };
          },
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: mockUserTryOnSelectMaybeSingle,
              }),
            }),
          }),
          update: (payload: unknown) => {
            mockUserTryOnUpdate(payload);
            return {
              eq: () => ({
                eq: async () => ({ error: { code: "42501", message: "RLS denied" } }),
              }),
            };
          },
          delete: () => ({
            eq: () => ({
              eq: mockTryOnDeleteEq,
            }),
          }),
        };
      }
      return {};
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => {
      if (table === "try_on_jobs") {
        return {
          update: (payload: unknown) => {
            mockAdminTryOnUpdate(payload);
            const chain = {
              eq: () => chain,
              in: () => chain,
              select: () => ({
                maybeSingle: mockAdminTryOnUpdateResult,
              }),
              then: (resolve: (v: unknown) => unknown) =>
                Promise.resolve(mockAdminTryOnUpdateResult()).then(resolve),
            };
            return chain;
          },
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: mockAdminTryOnReread,
              }),
            }),
          }),
        };
      }
      if (table === "product_events") {
        return {
          insert: mockAdminProductEventInsert,
        };
      }
      return {};
    },
  })),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkAiRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 9, reset: 0 }),
  };
});

vi.mock("@/lib/cloudinary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cloudinary")>();
  return {
    ...actual,
    isCloudinaryConfigured: () => true,
    uploadImageToCloudinary: (...args: unknown[]) => mockUploadToCloudinary(...args),
    deleteCloudinaryAsset: (...args: unknown[]) => mockDeleteCloudinary(...args),
    getSignedPrivateImageUrl: (id: string) => `https://res.cloudinary.com/demo/${id}`,
  };
});

vi.mock("@/lib/vton/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/vton/provider")>();
  return {
    ...actual,
    getVtonProviderConfig: () => ({
      configured: Boolean(process.env.VTON_API_URL && process.env.VTON_API_KEY),
      provider: "replicate",
      apiUrl: process.env.VTON_API_URL || "",
      apiKey: process.env.VTON_API_KEY || "",
    }),
    submitVtonJob: (...args: unknown[]) => mockSubmitVtonJob(...args),
    pollVtonJob: (...args: unknown[]) => mockPollVtonJob(...args),
  };
});

vi.mock("@/lib/vton/quota", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/vton/quota")>();
  return {
    ...actual,
    incrementDailySuccessfulVtonUsage: (...args: unknown[]) => mockIncrementUsage(...args),
  };
});

import { POST as tryOnPost } from "@/app/api/try-on/route";
import { GET as tryOnGet, DELETE as tryOnDelete } from "@/app/api/try-on/[jobId]/route";

const VALID_JOB_UUID = "11111111-1111-4111-8111-111111111111";

describe("Real Virtual Try-On pipeline", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.VTON_API_URL = "https://api.replicate.com/v1/predictions";
    process.env.VTON_API_KEY = "r8_test_key";
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    mockProfileSingle.mockResolvedValue({ data: { tier: "free" }, error: null });
    mockUploadToCloudinary.mockResolvedValue({
      url: "https://res.cloudinary.com/demo/stitchfits/user-uploads/user-1/img.png",
      publicId: "stitchfits/user-uploads/user-1/img",
      deliveryType: "authenticated",
    });
    mockDeleteCloudinary.mockResolvedValue({ deleted: true });
    mockAdminTryOnUpdateResult.mockResolvedValue({
      data: {
        id: VALID_JOB_UUID,
        status: "completed",
        result_image_url: "https://res.cloudinary.com/demo/stitchfits/try-on-results/user-1/out.png",
        result_public_id: "stitchfits/try-on-results/user-1/out",
      },
      error: null,
    });
    mockAdminTryOnReread.mockResolvedValue({ data: null, error: null });
    mockAdminProductEventInsert.mockResolvedValue({ error: null });
    mockTryOnDeleteEq.mockResolvedValue({ error: null });
    mockIncrementUsage.mockResolvedValue({ counted: true, alreadyCounted: false });
  });

  it("requires authentication (401)", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new NextRequest("http://localhost:3000/api/try-on", {
      method: "POST",
      body: JSON.stringify({
        productId: "prod-1",
        inputImageUrl: "https://res.cloudinary.com/demo/user.jpg",
        consentAccepted: true,
      }),
    });
    const res = await tryOnPost(req);
    expect(res.status).toBe(401);
  });

  it("rejects missing or false explicit photo consent with 400", async () => {
    const missingConsent = await tryOnPost(
      new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
        }),
      })
    );
    expect(missingConsent.status).toBe(400);

    const falseConsent = await tryOnPost(
      new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
          consentAccepted: false,
        }),
      })
    );
    expect(falseConsent.status).toBe(400);
    expect(mockUserTryOnInsert).not.toHaveBeenCalled();
    expect(mockSubmitVtonJob).not.toHaveBeenCalled();
  });

  it("returns 503 and never echoes original photo when VTON credentials are absent", async () => {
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
    expect(body.providerConfigured).toBe(false);
  });

  it("creates RLS-compliant pending row first and completes updates via service role only", async () => {
    mockSubmitVtonJob.mockResolvedValueOnce({
      providerName: "replicate",
      providerJobId: "rep-pred-1",
      status: "pending",
    });
    mockUserTryOnInsertSingle.mockResolvedValueOnce({
      data: { id: VALID_JOB_UUID },
      error: null,
    });

    const postReq = new NextRequest("http://localhost:3000/api/try-on", {
      method: "POST",
      body: JSON.stringify({
        productId: "prod-1",
        inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
        consentAccepted: true,
      }),
    });
    const postRes = await tryOnPost(postReq);
    expect(postRes.status).toBe(202);
    const postBody = await postRes.json();
    expect(postBody.jobId).toBe(VALID_JOB_UUID);
    expect(postBody.status).toBe("pending");
    expect(postBody.persistedToDb).toBe(true);
    expect(postBody.resultImageUrl).toBeNull();
    expect(mockIncrementUsage).not.toHaveBeenCalled();

    // Assert initial client insert matches 20261219 RLS policy
    const insertedRow = mockUserTryOnInsert.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(insertedRow).toMatchObject({
      user_id: "user-1",
      status: "pending",
      priority: 10,
      consent_accepted: true,
    });
    expect(insertedRow.result_image_url).toBeUndefined();
    expect(insertedRow.result_public_id).toBeUndefined();
    expect(insertedRow.provider_name).toBeUndefined();
    expect(insertedRow.provider_job_id).toBeUndefined();
    expect(insertedRow.error_message).toBeUndefined();
    expect(insertedRow.completed_at).toBeUndefined();

    // Privileged update used admin client, never user JWT client
    expect(mockAdminTryOnUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "pending",
        provider_name: "replicate",
        provider_job_id: "rep-pred-1",
      })
    );
    expect(mockUserTryOnUpdate).not.toHaveBeenCalled();

    // Poll job completion -> updates via service role & increments usage
    mockUserTryOnSelectMaybeSingle.mockResolvedValueOnce({
      data: {
        id: VALID_JOB_UUID,
        user_id: "user-1",
        status: "processing",
        provider_name: "replicate",
        provider_job_id: "rep-pred-1",
        result_image_url: null,
        result_public_id: null,
      },
      error: null,
    });
    mockPollVtonJob.mockResolvedValueOnce({
      status: "completed",
      outputImageUrl: "https://replicate.delivery/generated-garment.png",
    });
    mockUploadToCloudinary.mockResolvedValueOnce({
      url: "https://res.cloudinary.com/demo/stitchfits/try-on-results/user-1/out.png",
      publicId: "stitchfits/try-on-results/user-1/out",
      deliveryType: "authenticated",
    });

    const getRes = await tryOnGet(
      new NextRequest(`http://localhost:3000/api/try-on/${VALID_JOB_UUID}`),
      { params: Promise.resolve({ jobId: VALID_JOB_UUID }) }
    );
    expect(getRes.status).toBe(200);
    const getBody = await getRes.json();
    expect(getBody.status).toBe("completed");
    expect(getBody.persistedToDb).toBe(true);
    expect(getBody.resultImageUrl).toContain("stitchfits/try-on-results");
    expect(mockAdminTryOnUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "completed" })
    );
    expect(mockUserTryOnUpdate).not.toHaveBeenCalled();
    expect(mockIncrementUsage).toHaveBeenCalledTimes(1);
  });

  it("marks job failed via service role and does NOT count usage on inference error", async () => {
    mockUserTryOnInsertSingle.mockResolvedValueOnce({
      data: { id: VALID_JOB_UUID },
      error: null,
    });
    mockSubmitVtonJob.mockRejectedValueOnce(new Error("Upstream GPU timeout"));

    const res = await tryOnPost(
      new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
          consentAccepted: true,
        }),
      })
    );
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.quotaConsumed).toBe(false);
    expect(mockAdminTryOnUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ status: "failed" })
    );
    expect(mockIncrementUsage).not.toHaveBeenCalled();
  });

  it("reports persistedToDb=false and logs error safely when DB insert fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    mockUserTryOnInsertSingle.mockResolvedValueOnce({
      data: null,
      error: { code: "42501", message: "new row violates row-level security policy" },
    });
    mockSubmitVtonJob.mockResolvedValueOnce({
      providerName: "replicate",
      providerJobId: "rep-pred-rls",
      status: "pending",
    });

    const res = await tryOnPost(
      new NextRequest("http://localhost:3000/api/try-on", {
        method: "POST",
        body: JSON.stringify({
          productId: "prod-1",
          inputImageUrl: "data:image/png;base64,iVBORw0KGgo=",
          consentAccepted: true,
        }),
      })
    );
    expect(res.status).toBe(202);
    const body = await res.json();
    expect(body.persistedToDb).toBe(false);
    expect(errSpy).toHaveBeenCalledWith(
      "[try-on] Database operation failed:",
      expect.objectContaining({ operation: "insert_pending_job", code: "42501" })
    );
    errSpy.mockRestore();
  });

  it("enforces ownership on cross-user inputPublicId (403) and job polling (404)", async () => {
    const req = new NextRequest("http://localhost:3000/api/try-on", {
      method: "POST",
      body: JSON.stringify({
        productId: "prod-1",
        inputImageUrl: "https://res.cloudinary.com/demo/other.jpg",
        inputPublicId: "stitchfits/user-uploads/other-user/person_123",
        consentAccepted: true,
      }),
    });
    const res = await tryOnPost(req);
    expect(res.status).toBe(403);

    mockUserTryOnSelectMaybeSingle.mockResolvedValueOnce({ data: null, error: null });
    const getRes = await tryOnGet(
      new NextRequest(`http://localhost:3000/api/try-on/${VALID_JOB_UUID}`),
      { params: Promise.resolve({ jobId: VALID_JOB_UUID }) }
    );
    expect(getRes.status).toBe(404);
  });

  it("deletes Cloudinary assets and job record on DELETE /api/try-on/[jobId]", async () => {
    mockUserTryOnSelectMaybeSingle.mockResolvedValueOnce({
      data: {
        id: VALID_JOB_UUID,
        input_public_id: "stitchfits/user-uploads/user-1/in",
        result_public_id: "stitchfits/try-on-results/user-1/out",
      },
      error: null,
    });

    const delRes = await tryOnDelete(
      new NextRequest(`http://localhost:3000/api/try-on/${VALID_JOB_UUID}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ jobId: VALID_JOB_UUID }) }
    );
    expect(delRes.status).toBe(200);
    expect(mockDeleteCloudinary).toHaveBeenCalledTimes(2);
  });
});

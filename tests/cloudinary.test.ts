import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockDestroy = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: mockProfileSingle,
        }),
      }),
    }),
  })),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkAiRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 19, reset: 0 }),
  };
});

vi.mock("cloudinary", () => ({
  v2: {
    config: vi.fn(),
    utils: {
      api_sign_request: vi.fn(() => "mocked-hmac-signature"),
    },
    uploader: {
      destroy: (...args: unknown[]) => mockDestroy(...args),
      upload: vi.fn(),
    },
    url: vi.fn(() => "https://res.cloudinary.com/demo/image/authenticated/s--sig--/v1/test.png"),
  },
}));

import { createSignedUploadParams, CLOUDINARY_FOLDERS } from "@/lib/cloudinary";
import { POST as signaturePost } from "@/app/api/media/signature/route";
import { DELETE as mediaDelete } from "@/app/api/media/route";

describe("Cloudinary media integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "123456";
    process.env.CLOUDINARY_API_SECRET = "super-secret-do-not-leak";
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
    mockProfileSingle.mockResolvedValue({ data: { role: "user" } });
    mockDestroy.mockResolvedValue({ result: "ok" });
  });

  it("signs private user uploads under user-scoped folder without exposing API secret", () => {
    const payload = createSignedUploadParams({
      folder: CLOUDINARY_FOLDERS.USER_UPLOADS,
      ownerId: "user-1",
    });

    expect(payload.folder).toBe("stitchfits/user-uploads/user-1");
    expect(payload.deliveryType).toBe("authenticated");
    expect(payload.signature).toBe("mocked-hmac-signature");
    expect(JSON.stringify(payload)).not.toContain("super-secret-do-not-leak");
  });

  it("rejects unauthenticated signature requests (401)", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new NextRequest("http://localhost:3000/api/media/signature", {
      method: "POST",
      body: JSON.stringify({
        folder: "stitchfits/user-uploads",
        mimeType: "image/jpeg",
        fileSizeBytes: 1024,
      }),
    });
    const res = await signaturePost(req);
    expect(res.status).toBe(401);
  });

  it("rejects unsupported MIME types and oversized uploads (400)", async () => {
    const badMimeReq = new NextRequest("http://localhost:3000/api/media/signature", {
      method: "POST",
      body: JSON.stringify({
        folder: "stitchfits/user-uploads",
        mimeType: "image/svg+xml",
        fileSizeBytes: 1024,
      }),
    });
    expect((await signaturePost(badMimeReq)).status).toBe(400);

    const hugeFileReq = new NextRequest("http://localhost:3000/api/media/signature", {
      method: "POST",
      body: JSON.stringify({
        folder: "stitchfits/user-uploads",
        mimeType: "image/png",
        fileSizeBytes: 25 * 1024 * 1024,
      }),
    });
    expect((await signaturePost(hugeFileReq)).status).toBe(400);
  });

  it("blocks non-admin users from requesting product folder signatures (403)", async () => {
    const req = new NextRequest("http://localhost:3000/api/media/signature", {
      method: "POST",
      body: JSON.stringify({
        folder: "stitchfits/products",
        mimeType: "image/webp",
        fileSizeBytes: 5000,
      }),
    });
    const res = await signaturePost(req);
    expect(res.status).toBe(403);
  });

  it("blocks users from deleting another user's Cloudinary asset (403)", async () => {
    const req = new NextRequest("http://localhost:3000/api/media", {
      method: "DELETE",
      body: JSON.stringify({
        publicId: "stitchfits/user-uploads/other-user/asset_1",
        deliveryType: "authenticated",
      }),
    });
    const res = await mediaDelete(req);
    expect(res.status).toBe(403);
  });

  it("allows user to delete their own Cloudinary asset (200)", async () => {
    const req = new NextRequest("http://localhost:3000/api/media", {
      method: "DELETE",
      body: JSON.stringify({
        publicId: "stitchfits/user-uploads/user-1/asset_1",
        deliveryType: "authenticated",
      }),
    });
    const res = await mediaDelete(req);
    expect(res.status).toBe(200);
    expect(mockDestroy).toHaveBeenCalledTimes(1);
  });
});

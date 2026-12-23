import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  isBlockedPrivateHost,
  isValidUserUploadPublicId,
  validateTrustedUserInputImageUrl,
  validateTrustedVtonFetchUrl,
} from "@/lib/vton/url-security";

const mockGetUser = vi.fn();
const mockSubmitVtonJob = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === "profiles") {
        return { select: () => ({ eq: () => ({ single: async () => ({ data: { tier: "free" }, error: null }) }) }) };
      }
      if (table === "vton_usage") {
        return { select: () => ({ eq: () => ({ gte: async () => ({ count: 0, error: null }) }) }) };
      }
      if (table === "products") {
        return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }) }) };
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

vi.mock("@/lib/vton/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/vton/provider")>();
  return {
    ...actual,
    getVtonProviderConfig: () => ({
      configured: true,
      provider: "fashn-hf",
      apiUrl: "https://fashn-ai-fashn-vton-1-5.hf.space",
      apiKey: "hf_test",
    }),
    submitVtonJob: (...args: unknown[]) => mockSubmitVtonJob(...args),
  };
});

import { POST as tryOnPost } from "@/app/api/try-on/route";

describe("Task 10: VTON SSRF Prevention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://myproj123.supabase.co";
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "stitchfits-prod";
    mockGetUser.mockResolvedValue({ data: { user: { id: "user-abc" } }, error: null });
  });

  it("blocks private IPs, metadata endpoints, loopback, and obfuscated IP literals", () => {
    for (const host of [
      "localhost",
      "127.0.0.1",
      "169.254.169.254",
      "10.0.0.1",
      "172.16.0.5",
      "192.168.1.10",
      "100.64.0.1",
      "::1",
      "[::ffff:127.0.0.1]",
      "fe80::1",
      "2130706433",
      "0x7f000001",
      "internal.local",
      "service.internal",
    ]) {
      expect(isBlockedPrivateHost(host)).toBe(true);
    }
    expect(isBlockedPrivateHost("res.cloudinary.com")).toBe(false);
    expect(isBlockedPrivateHost("myproj123.supabase.co")).toBe(false);
  });

  it("allows ONLY exact configured Cloudinary cloud + user path or exact Supabase host + signed bucket path", () => {
    expect(
      validateTrustedUserInputImageUrl(
        "https://res.cloudinary.com/stitchfits-prod/image/authenticated/s--sig--/v1/stitchfits/user-uploads/user-abc/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(true);

    expect(
      validateTrustedUserInputImageUrl(
        "https://myproj123.supabase.co/storage/v1/object/sign/try-on-images/user-abc/photo.jpg?token=abc",
        "user-abc"
      ).ok
    ).toBe(true);

    // Reject wildcard / foreign Supabase project
    expect(
      validateTrustedUserInputImageUrl(
        "https://attacker.supabase.co/storage/v1/object/sign/try-on-images/user-abc/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);

    // Reject wrong Supabase bucket or wrong user folder or prefix collision
    expect(
      validateTrustedUserInputImageUrl(
        "https://myproj123.supabase.co/storage/v1/object/public/try-on-images/user-abc/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);
    expect(
      validateTrustedUserInputImageUrl(
        "https://myproj123.supabase.co/storage/v1/object/sign/try-on-images/user-abc-evil/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);

    // Reject foreign Cloudinary cloud or cross-user folder or traversal
    expect(
      validateTrustedUserInputImageUrl(
        "https://res.cloudinary.com/other-cloud/image/upload/v1/stitchfits/user-uploads/user-abc/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);
    expect(
      validateTrustedUserInputImageUrl(
        "https://res.cloudinary.com/stitchfits-prod/image/authenticated/v1/stitchfits/user-uploads/other-user/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);
    expect(
      validateTrustedUserInputImageUrl(
        "https://res.cloudinary.com/stitchfits-prod/image/authenticated/v1/stitchfits/user-uploads/user-abc/../other/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);
    expect(
      validateTrustedUserInputImageUrl(
        "https://res.cloudinary.com/stitchfits-prod/image/authenticated/v1/stitchfits/user-uploads/user-abc/%2e%2e/other/photo.jpg",
        "user-abc"
      ).ok
    ).toBe(false);

    // Reject arbitrary external, credentials, custom port, or http
    expect(validateTrustedUserInputImageUrl("https://evil.example/photo.jpg", "user-abc").ok).toBe(false);
    expect(validateTrustedUserInputImageUrl("https://169.254.169.254/latest/meta-data/", "user-abc").ok).toBe(false);
    expect(validateTrustedUserInputImageUrl("https://user:pass@res.cloudinary.com/stitchfits-prod/image/upload/v1/stitchfits/user-uploads/user-abc/photo.jpg", "user-abc").ok).toBe(false);
    expect(validateTrustedUserInputImageUrl("https://res.cloudinary.com:8443/stitchfits-prod/image/upload/v1/stitchfits/user-uploads/user-abc/photo.jpg", "user-abc").ok).toBe(false);
  });

  it("validates publicId strictly and prevents traversal", () => {
    expect(isValidUserUploadPublicId("stitchfits/user-uploads/user-abc/vton_123.jpg", "user-abc")).toBe(true);
    expect(isValidUserUploadPublicId("stitchfits/user-uploads/user-abc/../other/a.jpg", "user-abc")).toBe(false);
    expect(isValidUserUploadPublicId("stitchfits/user-uploads/user-abc/sub/a.jpg", "user-abc")).toBe(false);
    expect(isValidUserUploadPublicId("stitchfits/user-uploads/other/a.jpg", "user-abc")).toBe(false);
  });

  it("validates garment fetch URLs strictly against exact storage hosts and images.unsplash.com", () => {
    expect(validateTrustedVtonFetchUrl("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80").ok).toBe(true);
    expect(validateTrustedVtonFetchUrl("https://res.cloudinary.com/stitchfits-prod/image/upload/v1/stitchfits/products/a.jpg").ok).toBe(true);
    expect(validateTrustedVtonFetchUrl("https://myproj123.supabase.co/storage/v1/object/public/products/a.jpg").ok).toBe(true);
    expect(validateTrustedVtonFetchUrl("https://other.supabase.co/storage/v1/object/public/products/a.jpg").ok).toBe(false);
    expect(validateTrustedVtonFetchUrl("https://evil.example/garment.jpg").ok).toBe(false);
  });

  it("rejects untrusted external URLs in POST /api/try-on with 400 before invoking provider", async () => {
    for (const badUrl of [
      "https://evil.example/person.jpg",
      "https://attacker.supabase.co/storage/v1/object/sign/try-on-images/user-abc/p.jpg",
      "https://169.254.169.254/latest/meta-data/",
      "https://res.cloudinary.com/other-cloud/image/upload/v1/stitchfits/user-uploads/user-abc/p.jpg",
    ]) {
      const res = await tryOnPost(
        new NextRequest("http://localhost:3000/api/try-on", {
          method: "POST",
          body: JSON.stringify({
            productId: "prod-1",
            inputImageUrl: badUrl,
            consentAccepted: true,
          }),
        })
      );
      expect(res.status).toBe(400);
    }
    expect(mockSubmitVtonJob).not.toHaveBeenCalled();
  });
});

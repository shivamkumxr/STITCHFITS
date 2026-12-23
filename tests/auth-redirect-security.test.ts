import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { resolveSafeAuthOrigin } from "@/lib/auth/origin";
import { getSafeRedirectUrl } from "@/lib/utils";

const mockExchangeCode = vi.fn();
const mockVerifyOtp = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockResolvedValue({
    auth: {
      exchangeCodeForSession: (...args: unknown[]) => mockExchangeCode(...args),
      verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
    },
  }),
}));

vi.mock("@/lib/supabase/profile", () => ({
  ensureUserProfile: vi.fn().mockResolvedValue(undefined),
}));

import { GET as callbackGet } from "@/app/auth/callback/route";

describe("Task 11: Authentication Redirect Security", () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env = { ...originalEnv };
    process.env.NEXT_PUBLIC_SITE_URL = "https://stitchfits.vercel.app";
    delete process.env.VERCEL_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("ignores spoofed Origin, X-Forwarded-Host, and Host headers in production", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";

    expect(
      resolveSafeAuthOrigin({
        originHeader: "https://evil.example",
        forwardedHost: "phish.example",
        hostHeader: "attacker.example",
        forwardedProto: "https",
        fallbackUrl: "https://spoofed.example",
      })
    ).toBe("https://stitchfits.vercel.app");

    // Also blocks localhost spoofing in production when site URL is https://stitchfits.vercel.app
    expect(
      resolveSafeAuthOrigin({
        originHeader: "http://localhost:3000",
        hostHeader: "localhost:3000",
      })
    ).toBe("https://stitchfits.vercel.app");
  });

  it("allows configured NEXT_PUBLIC_SITE_URL and platform VERCEL_URL in production", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    process.env.VERCEL_URL = "stitchfits-git-preview.vercel.app";

    expect(
      resolveSafeAuthOrigin({
        originHeader: "https://stitchfits.vercel.app",
      })
    ).toBe("https://stitchfits.vercel.app");

    expect(
      resolveSafeAuthOrigin({
        forwardedHost: "stitchfits-git-preview.vercel.app",
        forwardedProto: "https",
      })
    ).toBe("https://stitchfits-git-preview.vercel.app");
  });

  it("allows loopback hosts in non-production while still rejecting external spoofed hosts", () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "test";

    expect(
      resolveSafeAuthOrigin({
        hostHeader: "localhost:3001",
      })
    ).toBe("http://localhost:3001");

    expect(
      resolveSafeAuthOrigin({
        originHeader: "https://evil.example",
        forwardedHost: "evil.example",
      })
    ).toBe("https://stitchfits.vercel.app");
  });

  it("blocks open-redirect bypasses including tab-embedded double slashes in getSafeRedirectUrl", () => {
    expect(getSafeRedirectUrl("/account")).toBe("/account");
    expect(getSafeRedirectUrl("/product/prod-1?tab=reviews")).toBe("/product/prod-1?tab=reviews");
    expect(getSafeRedirectUrl("https://evil.example")).toBe("/");
    expect(getSafeRedirectUrl("//evil.example")).toBe("/");
    expect(getSafeRedirectUrl(" //evil.example")).toBe("/");
    expect(getSafeRedirectUrl("/\t/evil.example")).toBe("/");
    expect(getSafeRedirectUrl("/\\evil.example")).toBe("/");
    expect(getSafeRedirectUrl("javascript:alert(1)")).toBe("/");
  });

  it("redirects /auth/callback strictly to trusted origin even with spoofed headers", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    mockExchangeCode.mockResolvedValueOnce({
      data: { user: { id: "u-1" } },
      error: null,
    });

    const req = new NextRequest(
      "https://stitchfits.vercel.app/auth/callback?code=valid-code&next=/account",
      {
        headers: {
          origin: "https://evil.example",
          "x-forwarded-host": "evil.example",
          host: "evil.example",
        },
      }
    );

    const res = await callbackGet(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://stitchfits.vercel.app/account");
  });

  it("rejects external next param in /auth/callback and falls back safely", async () => {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    mockExchangeCode.mockResolvedValueOnce({
      data: { user: { id: "u-1" } },
      error: null,
    });

    const req = new NextRequest(
      "https://stitchfits.vercel.app/auth/callback?code=valid-code&next=//evil.example/steal"
    );

    const res = await callbackGet(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://stitchfits.vercel.app/");
  });
});

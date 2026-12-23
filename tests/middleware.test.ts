import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();

vi.mock("@supabase/ssr", () => ({
  createServerClient: vi.fn().mockImplementation(() => ({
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

import { middleware } from "@/middleware";

describe("middleware auth & admin protections", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://ncndbdtsrdsimgkyvwbb.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-test";
  });

  it("skips remote supabase.auth.getUser() on anonymous public routes", async () => {
    const req = new NextRequest("http://localhost:3000/");
    const res = await middleware(req);
    expect(res.status).toBe(200);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("redirects unauthenticated /account requests to /login?next=/account without remote auth call", async () => {
    const req = new NextRequest("http://localhost:3000/account");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login?next=%2Faccount");
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("blocks unauthenticated /api/admin calls with 401 without remote auth call", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/tags", { method: "POST" });
    const res = await middleware(req);
    expect(res.status).toBe(401);
    expect(mockGetUser).not.toHaveBeenCalled();
  });

  it("blocks unverified email users from /account with redirect to /login?error=unverified", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: {
        user: {
          id: "u-unverified",
          email_confirmed_at: null,
          app_metadata: { provider: "email" },
        },
      },
    });
    const req = new NextRequest("http://localhost:3000/account", {
      headers: { cookie: "sb-ncndbdtsrdsimgkyvwbb-auth-token=test-token" },
    });
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("error=unverified");
  });

  it("blocks non-admin /api/admin calls with 403", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" } });
    const req = new NextRequest("http://localhost:3000/api/admin/tags", {
      method: "POST",
      headers: { cookie: "sb-ncndbdtsrdsimgkyvwbb-auth-token=test-token" },
    });
    const res = await middleware(req);
    expect(res.status).toBe(403);
  });

  it("redirects non-admin /admin page requests to /", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" } });
    const req = new NextRequest("http://localhost:3000/admin", {
      headers: { cookie: "sb-ncndbdtsrdsimgkyvwbb-auth-token=test-token" },
    });
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/");
  });

  it("allows admin user through /admin", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "admin-1", email_confirmed_at: "2026-01-01T00:00:00Z" } },
    });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "admin" } });
    const req = new NextRequest("http://localhost:3000/admin", {
      headers: { cookie: "sb-ncndbdtsrdsimgkyvwbb-auth-token=test-token" },
    });
    const res = await middleware(req);
    expect(res.status).toBe(200);
  });
});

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

  it("redirects unauthenticated /account requests to /login?next=/account", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new NextRequest("http://localhost:3000/account");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toContain("/login?next=%2Faccount");
  });

  it("blocks unauthenticated /api/admin calls with 401", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null } });
    const req = new NextRequest("http://localhost:3000/api/admin/tags", { method: "POST" });
    const res = await middleware(req);
    expect(res.status).toBe(401);
  });

  it("blocks non-admin /api/admin calls with 403", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" } });
    const req = new NextRequest("http://localhost:3000/api/admin/tags", { method: "POST" });
    const res = await middleware(req);
    expect(res.status).toBe(403);
  });

  it("redirects non-admin /admin page requests to /", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "user-1" } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "user" } });
    const req = new NextRequest("http://localhost:3000/admin");
    const res = await middleware(req);
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).pathname).toBe("/");
  });

  it("allows admin user through /admin", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "admin-1" } } });
    mockProfileSingle.mockResolvedValueOnce({ data: { role: "admin" } });
    const req = new NextRequest("http://localhost:3000/admin");
    const res = await middleware(req);
    expect(res.status).toBe(200);
  });
});

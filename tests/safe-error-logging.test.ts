import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { getSafeErrorLogFields, redactPotentialSecrets } from "@/lib/ai/error-log";

const mockCheckAiRateLimit = vi.fn();
const mockGetUser = vi.fn();
const mockProfileSingle = vi.fn();
const mockCreateGroqCompletion = vi.fn();

vi.mock("@/lib/rate-limit", () => ({
  checkAiRateLimit: (...args: unknown[]) => mockCheckAiRateLimit(...args),
  createRateLimitErrorResponse: (res: { reset: number }, message: string) =>
    new Response(JSON.stringify({ error: message, reset: res.reset }), { status: 429 }),
}));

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
      const chain = {
        select: () => chain,
        eq: () => chain,
        lte: () => chain,
        in: () => chain,
        order: () => chain,
        range: async () => ({ data: [], count: 0, error: null }),
        then: (resolve: (v: unknown) => unknown) => resolve({ data: [], error: null }),
      };
      return chain;
    },
  })),
}));

vi.mock("@/lib/ai/groq-client", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/ai/groq-client")>();
  return {
    ...actual,
    createGroqCompletionWithFallback: (...args: unknown[]) => mockCreateGroqCompletion(...args),
  };
});

vi.mock("@/lib/ai/usage-logger", () => ({
  logAiUsage: vi.fn().mockResolvedValue(undefined),
}));

import { POST as adminTagsPost } from "@/app/api/admin/tags/route";
import { POST as aiSearchPost } from "@/app/api/ai-search/route";
import { POST as stylistPost } from "@/app/api/stylist/route";

function makeSensitiveGroqError(): Error {
  const err = new Error(
    "APIError 401 Authorization: Bearer gsk_super_secret_key_123 hf_secret_456 sbp_secret_789"
  ) as Error & {
    status: number;
    code: string;
    headers: Record<string, string>;
    request: { headers: Record<string, string> };
  };
  err.status = 401;
  err.code = "invalid_api_key";
  err.headers = { authorization: "Bearer gsk_header_secret" };
  err.request = { headers: { authorization: "Bearer gsk_request_secret" } };
  return err;
}

describe("Task 9: Safe Groq Error Logging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = "gsk_test_dummy_key_for_unit_tests";
    mockCheckAiRateLimit.mockResolvedValue({ success: true, remaining: 15, reset: 0 });
    mockGetUser.mockResolvedValue({ data: { user: { id: "admin-1" } }, error: null });
    mockProfileSingle.mockResolvedValue({ data: { role: "admin" }, error: null });
    mockCreateGroqCompletion.mockRejectedValue(makeSensitiveGroqError());
  });

  it("redacts Bearer tokens, API keys, and strips headers/request/stack metadata", () => {
    const redacted = redactPotentialSecrets(
      "authorization: Bearer gsk_abc123 hf_xyz789 sbp_tok999"
    );
    expect(redacted).not.toContain("gsk_abc123");
    expect(redacted).not.toContain("hf_xyz789");
    expect(redacted).not.toContain("sbp_tok999");
    expect(redacted).toContain("[REDACTED]");

    const fields = getSafeErrorLogFields(makeSensitiveGroqError());
    expect(fields).toMatchObject({
      name: "Error",
      status: 401,
      code: "invalid_api_key",
    });
    expect(fields).not.toHaveProperty("headers");
    expect(fields).not.toHaveProperty("request");
    expect(fields).not.toHaveProperty("stack");
    expect(JSON.stringify(fields)).not.toContain("gsk_super_secret");
    expect(JSON.stringify(fields)).not.toContain("gsk_header_secret");
    expect(JSON.stringify(fields)).not.toContain("gsk_request_secret");
  });

  it("sanitizes Groq error logging in POST /api/admin/tags and returns fallback tags", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const req = new NextRequest("http://localhost:3000/api/admin/tags", {
      method: "POST",
      body: JSON.stringify({ title: "Linen Shirt", category: "Shirts" }),
    });

    const res = await adminTagsPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.tags)).toBe(true);
    expect(json.tags.length).toBeGreaterThan(0);

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const [label, payload] = warnSpy.mock.calls[0];
    expect(label).toContain("[admin/tags]");
    expect(payload).toMatchObject({
      endpoint: "/api/admin/tags",
      name: "Error",
      status: 401,
      code: "invalid_api_key",
    });
    expect(payload).not.toHaveProperty("headers");
    expect(payload).not.toHaveProperty("request");
    expect(JSON.stringify(payload)).not.toContain("gsk_");
    warnSpy.mockRestore();
  });

  it("sanitizes Groq error logging in POST /api/ai-search and uses regex fallback", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const req = new NextRequest("http://localhost:3000/api/ai-search", {
      method: "POST",
      body: JSON.stringify({ query: "linen shirt" }),
    });

    const res = await aiSearchPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.products)).toBe(true);

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const [label, payload] = warnSpy.mock.calls[0];
    expect(label).toContain("[ai-search]");
    expect(payload).toMatchObject({
      endpoint: "/api/ai-search",
      name: "Error",
      status: 401,
      code: "invalid_api_key",
    });
    expect(payload).not.toHaveProperty("headers");
    expect(payload).not.toHaveProperty("request");
    expect(JSON.stringify(payload)).not.toContain("gsk_");
    warnSpy.mockRestore();
  });

  it("sanitizes Groq error logging in POST /api/stylist and returns fallback recommendations", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const req = new NextRequest("http://localhost:3000/api/stylist", {
      method: "POST",
      body: JSON.stringify({
        occasion: "Casual",
        budget: 5000,
        gender: "Women",
        stylePreference: "Minimal",
        size: "M",
      }),
    });

    const res = await stylistPost(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(Array.isArray(json.recommendations)).toBe(true);

    const groqWarn = warnSpy.mock.calls.find(
      (call) => typeof call[0] === "string" && call[0].includes("[stylist]")
    );
    expect(groqWarn).toBeDefined();
    const payload = groqWarn![1];
    expect(payload).toMatchObject({
      endpoint: "/api/stylist",
      name: "Error",
      status: 401,
      code: "invalid_api_key",
    });
    expect(payload).not.toHaveProperty("headers");
    expect(payload).not.toHaveProperty("request");
    expect(JSON.stringify(payload)).not.toContain("gsk_");
    warnSpy.mockRestore();
  });
});

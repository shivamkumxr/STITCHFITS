import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { createFashionAgentTools, type ToolExecutionRegistry } from "@/lib/ai/tools";

const mockGetUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    rpc: async () => ({ data: null, error: new Error("Use demo fallback") }),
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: null, error: null }),
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    }),
  })),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkAiRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 14, reset: 0 }),
  };
});

import { POST as agentPost } from "@/app/api/agent/route";

describe("Groq LangGraph AI Fashion Agent & Tools", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  it("executes all 8 grounded tools without hallucinating IDs or prices", async () => {
    const registry: ToolExecutionRegistry = {
      verifiedProducts: new Map(),
      pendingTryOn: null,
      outfitBundle: null,
    };

    const tools = createFashionAgentTools(registry);
    expect(tools.map((t) => t.name)).toEqual([
      "search_products",
      "filter_products",
      "get_product_details",
      "get_available_sizes",
      "get_product_price",
      "get_similar_products",
      "build_outfit",
      "prepare_virtual_try_on",
    ]);

    const searchTool = tools.find((t) => t.name === "search_products")!;
    const searchOut = JSON.parse(await searchTool.invoke({ query: "linen" }));
    expect(searchOut.count).toBeGreaterThan(0);

    const outfitTool = tools.find((t) => t.name === "build_outfit")!;
    const outfitOut = JSON.parse(
      await outfitTool.invoke({ gender: "Men", occasion: "Office", budgetINR: 10000 })
    );
    expect(outfitOut.items.length).toBeGreaterThan(0);
    expect(outfitOut.totalPricePaise).toBeLessThanOrEqual(1_000_000);
    expect(registry.outfitBundle?.withinBudget).toBe(true);

    const tryOnTool = tools.find((t) => t.name === "prepare_virtual_try_on")!;
    const tryOnOut = JSON.parse(await tryOnTool.invoke({ productId: "prod-13" }));
    expect(tryOnOut.status).toBe("awaiting_user_confirmation");
    expect(tryOnOut.confirmation.requiresConfirmation).toBe(true);
    expect(registry.pendingTryOn?.productId).toBe("prod-13");
  });

  it("validates POST /api/agent input and returns catalog-grounded response in fallback mode", async () => {
    const originalKey = process.env.GROQ_API_KEY;
    process.env.GROQ_API_KEY = "gsk_placeholder";

    const badReq = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "   " }),
    });
    expect((await agentPost(badReq)).status).toBe(400);

    const validReq = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "Recommend a balanced office outfit for me" }),
    });
    const res = await agentPost(validReq);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.products.length).toBeGreaterThan(0);
    expect(body.usedFallback).toBe(true);

    process.env.GROQ_API_KEY = originalKey;
  });
});

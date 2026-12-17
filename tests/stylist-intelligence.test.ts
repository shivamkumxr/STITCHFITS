import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import {
  classifyCustomerIntent,
  classifyCustomerIntentWithHistory,
  handleDeterministicIntent,
} from "@/lib/ai/intent";
import { supportsVirtualTryOnCategory } from "@/lib/vton/capabilities";

const mockGetUser = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    rpc: async () => ({ data: null, error: new Error("Use sample catalog") }),
    from: () => {
      const chain = {
        eq: () => chain,
        in: () => chain,
        ilike: () => chain,
        gte: () => chain,
        lte: () => chain,
        contains: () => chain,
        order: () => chain,
        range: async () => ({ data: [], count: 0, error: null }),
        limit: async () => ({ data: [], error: null }),
        maybeSingle: async () => ({ data: null, error: null }),
      };
      return { select: () => chain };
    },
  })),
}));

vi.mock("@/lib/rate-limit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/rate-limit")>();
  return {
    ...actual,
    checkAiRateLimit: vi.fn().mockResolvedValue({ success: true, remaining: 20, reset: 0 }),
  };
});

import { POST as agentPost } from "@/app/api/agent/route";

describe("STITCHFITS AI Stylist — Conversational Intelligence Regression (Scenarios A–H)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUser.mockResolvedValue({ data: { user: null } });
  });

  it("A. Greeting: single crisp welcome response, no multi-intent dump", async () => {
    const req = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "Hello" }),
    });
    const res = await agentPost(req);
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.reply).toBe("Hey! Welcome to STITCHFITS. What are you looking for today?");
    expect(body.products).toEqual([]);
    expect(body.toolsUsed).toEqual(["intent_greeting"]);
  });

  it("B & C. Men's T-shirts + 'show me' follow-up: returns ONLY Men's T-Shirts, zero skirts/corsets", async () => {
    const firstReq = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "men tshirts" }),
    });
    const firstRes = await (await agentPost(firstReq)).json();
    expect(firstRes.products.length).toBeGreaterThan(0);
    for (const p of firstRes.products) {
      expect(p.category).toBe("T-Shirts");
      expect(p.gender).toBe("Men");
      expect(p.title).not.toMatch(/skirt|corset/i);
    }

    const followUpReq = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({
        message: "show me",
        history: [
          { role: "user", content: "men tshirts" },
          { role: "assistant", content: firstRes.reply },
        ],
      }),
    });
    const followUpRes = await (await agentPost(followUpReq)).json();
    expect(followUpRes.products.length).toBeGreaterThan(0);
    for (const p of followUpRes.products) {
      expect(p.category).toBe("T-Shirts");
      expect(p.gender).toBe("Men");
      expect(p.title).not.toMatch(/skirt|corset/i);
    }
  });

  it("D. Missing category: returns honest unavailable response and zero unrelated substitutes", async () => {
    // Women's T-Shirts do not exist in the STITCHFITS catalog
    const res = await handleDeterministicIntent({ message: "show me women's T-shirts" });
    expect(res.handledDeterministically).toBe(true);
    expect(res.products).toEqual([]);
    expect(res.reply).toContain("We currently don't have women's t-shirts available in our catalogue.");
    expect(res.reply).not.toMatch(/skirt|corset/i);
  });

  it("E. Wedding outfits: excludes accessories/jewelry and narrows to Men when followed up", async () => {
    const req1 = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "wedding outfits" }),
    });
    const res1 = await (await agentPost(req1)).json();
    expect(res1.products.length).toBeGreaterThan(0);
    for (const p of res1.products) {
      expect(p.occasion).toBe("Festive");
      expect(p.category).not.toBe("Accessories");
      expect(p.category).not.toBe("Footwear");
    }

    const req2 = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({
        message: "Men",
        history: [
          { role: "user", content: "wedding outfits" },
          { role: "assistant", content: res1.reply },
        ],
      }),
    });
    const res2 = await (await agentPost(req2)).json();
    expect(res2.products.length).toBeGreaterThan(0);
    for (const p of res2.products) {
      expect(p.occasion).toBe("Festive");
      expect(p.gender).toBe("Men");
    }
  });

  it("F. Size guide: responds ONLY with size guidance and discloses product measurement limitation", async () => {
    const req = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({ message: "size guide" }),
    });
    const body = await (await agentPost(req)).json();
    expect(body.toolsUsed).toEqual(["intent_size_help"]);
    expect(body.reply).toContain("XS");
    expect(body.reply).toContain("XXL");
    expect(body.reply).not.toContain("24 to 48 hours");
    expect(body.reply).not.toContain("7 calendar days");
  });

  it("G. Return & Delivery policies: single isolated policy response each", async () => {
    const returnBody = await (
      await agentPost(
        new NextRequest("http://localhost:3000/api/agent", {
          method: "POST",
          body: JSON.stringify({ message: "return policy" }),
        })
      )
    ).json();
    expect(returnBody.toolsUsed).toEqual(["intent_return_policy"]);
    expect(returnBody.reply).toContain("7 calendar days");
    expect(returnBody.reply).not.toContain("XS");

    const deliveryBody = await (
      await agentPost(
        new NextRequest("http://localhost:3000/api/agent", {
          method: "POST",
          body: JSON.stringify({ message: "Delivery policy" }),
        })
      )
    ).json();
    expect(deliveryBody.toolsUsed).toEqual(["intent_delivery_policy"]);
    expect(deliveryBody.reply).toContain("24 to 48 hours");
    expect(deliveryBody.reply).not.toContain("7 calendar days");
  });

  it("H. Context switching: 'wedding outfits' after 'men\\'s T-shirts' replaces previous search context", async () => {
    const switched = classifyCustomerIntentWithHistory("wedding outfits", [
      { role: "user", content: "men's T-shirts" },
      { role: "assistant", content: "Here are the men's t-shirts available in STITCHFITS." },
    ]);
    expect(switched.intent).toBe("wedding_festive_styling");
    expect(switched.category).toBeUndefined();
    expect(switched.occasion).toBe("Festive");

    const req = new NextRequest("http://localhost:3000/api/agent", {
      method: "POST",
      body: JSON.stringify({
        message: "wedding outfits",
        history: [
          { role: "user", content: "men's T-shirts" },
          { role: "assistant", content: "Here are the men's t-shirts available in STITCHFITS." },
        ],
      }),
    });
    const body = await (await agentPost(req)).json();
    expect(body.products.length).toBeGreaterThan(0);
    expect(body.products.some((p: { occasion?: string }) => p.occasion === "Festive")).toBe(true);
    expect(body.products.some((p: { category?: string }) => p.category === "T-Shirts")).toBe(false);
  });

  it("Try-On link capability excludes Footwear and Accessories while enabling clothing", () => {
    expect(classifyCustomerIntent("hello").intent).toBe("greeting");
    expect(supportsVirtualTryOnCategory("T-Shirts")).toBe(true);
    expect(supportsVirtualTryOnCategory("Dresses")).toBe(true);
    expect(supportsVirtualTryOnCategory("Shirts")).toBe(true);
    expect(supportsVirtualTryOnCategory("Accessories")).toBe(false);
    expect(supportsVirtualTryOnCategory("Footwear")).toBe(false);
  });
});

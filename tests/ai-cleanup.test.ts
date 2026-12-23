import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { sanitizeAiReply, sanitizeForSpeech } from "@/lib/ai/text-sanitizer";
import { classifyCustomerIntent, handleDeterministicIntent } from "@/lib/ai/intent";
import { supportsVirtualTryOnCategory } from "@/lib/vton/capabilities";
import { POST as assistantPost } from "@/app/api/assistant/route";

const mockCheckAiRateLimit = vi.fn();
const mockGetUser = vi.fn();
const mockOrdersLimit = vi.fn();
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
      if (table === "orders") {
        return {
          select: () => ({
            eq: () => ({
              order: () => ({
                limit: mockOrdersLimit,
              }),
            }),
          }),
        };
      }
      const chain = {
        eq: () => chain,
        ilike: () => chain,
        lte: () => chain,
        in: () => chain,
        order: () => chain,
        limit: async () => ({ data: [], error: null }),
      };
      return { select: () => chain };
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

vi.mock("@/lib/catalog/repository", () => ({
  UUID_REGEX: /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
  queryCatalogProducts: vi.fn(async (params: { maxPriceInRupees?: number; category?: string; occasion?: string; gender?: string }) => {
    if (params.category === "Footwear" && params.maxPriceInRupees === 2000) {
      return { products: [], total: 0 };
    }
    if (params.occasion === "Festive") {
      return {
        products: [
          {
            id: "prod-festive-1",
            title: "Embroidered Raw Silk Kurta Set",
            brand: "STITCHFITS Atelier",
            price: 699000,
            category: "Dresses",
            gender: "Women",
            occasion: "Festive",
            sizes: ["S", "M", "L"],
            colors: ["ivory", "gold"],
            image_urls: ["/images/look-item-corset.jpg"],
            description: "Festive ensemble",
            affiliate_link: "https://example.com",
            is_available: true,
            is_active: true,
            stock: 5,
          },
        ],
        total: 1,
      };
    }
    return {
      products: [
        {
          id: "prod-shirt-1",
          title: "Tailored Linen Black Shirt",
          brand: "STITCHFITS Studio",
          price: 249000,
          category: "Shirts",
          gender: "Men",
          occasion: "Casual",
          sizes: ["S", "M", "L", "XL"],
          colors: ["black"],
          image_urls: ["/images/look-item-blazer.jpg"],
          description: "Breathable linen shirt",
          affiliate_link: "https://example.com",
          is_available: true,
          is_active: true,
          stock: 10,
        },
      ],
      total: 1,
    };
  }),
}));

describe("AI Agent Response Cleanup & Intent Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GROQ_API_KEY = "gsk_test_dummy_key_for_unit_tests";
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";
    mockCheckAiRateLimit.mockResolvedValue({ success: true, remaining: 10, reset: 0 });
    mockGetUser.mockResolvedValue({ data: { user: null } });
    mockOrdersLimit.mockResolvedValue({ data: [], error: null });
  });

  it("1-2. classifies and handles greeting cleanly without Markdown", async () => {
    const req = new NextRequest("http://localhost:3000/api/assistant", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", content: "Hi" }] }),
    });
    const res = await assistantPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.intent).toBe("greeting");
    expect(json.reply).toBe("Hey! Welcome to STITCHFITS. What are you looking for today?");
    expect(json.reply).not.toMatch(/###|\*\*|---/);
  });

  it("3-4. handles product discovery and recommendations using catalog context", async () => {
    mockCreateGroqCompletion.mockResolvedValue({
      completion: {
        choices: [
          {
            message: {
              content:
                "### Top Pick\nHere is our **Tailored Linen Black Shirt** at ₹2,490. Do you prefer relaxed or tailored fits?",
            },
          },
        ],
      },
      modelUsed: "openai/gpt-oss-120b",
    });

    const req = new NextRequest("http://localhost:3000/api/assistant", {
      method: "POST",
      body: JSON.stringify({ messages: [{ role: "user", content: "Suggest an outfit for office" }] }),
    });
    const res = await assistantPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.products.length).toBeGreaterThan(0);
    expect(json.reply).not.toContain("###");
    expect(json.reply).not.toContain("**");
    expect(json.reply).toContain("₹2,490");
  });

  it("5. handles budget-bounded empty catalog results honestly without hallucinating", async () => {
    const res = await handleDeterministicIntent({ message: "Show sneakers under ₹2000" });
    expect(res.handledDeterministically).toBe(true);
    expect(res.intent).toBe("category_search");
    expect(res.products).toEqual([]);
    expect(res.reply).toContain("don't have footwear available");
  });

  it("6. handles size guidance cleanly with disclosure and product sizes", async () => {
    const genericSize = await handleDeterministicIntent({ message: "Size guide & fit help." });
    expect(genericSize.handledDeterministically).toBe(true);
    expect(genericSize.intent).toBe("size_help");
    expect(genericSize.reply).toContain("XS");
    expect(genericSize.reply).toContain("unavailable");

    const itemSize = await handleDeterministicIntent({ message: "What size for tailored linen black shirt?" });
    expect(itemSize.handledDeterministically).toBe(true);
    expect(itemSize.reply).toContain("S, M, L, XL");
    expect(itemSize.reply).toContain('36"');
  });

  it("7. handles wedding and festive outfits concisely with real catalog matches", async () => {
    const res = await handleDeterministicIntent({ message: "Wedding & festive outfits." });
    expect(res.handledDeterministically).toBe(true);
    expect(res.intent).toBe("wedding_festive_styling");
    expect(res.products.length).toBe(1);
    expect(res.reply).not.toMatch(/\|---|\*\*|###/);
  });

  it("8-9. checks delivery policy, Virtual Try-On availability, and VTON category gating", async () => {
    expect(classifyCustomerIntent("Delivery policy").intent).toBe("delivery_policy");
    expect(supportsVirtualTryOnCategory("Shirts")).toBe(true);
    expect(supportsVirtualTryOnCategory("Accessories")).toBe(false);
    expect(supportsVirtualTryOnCategory("Footwear")).toBe(false);

    const vtonEnabled = await handleDeterministicIntent({ message: "Can I try this outfit virtually?" });
    expect(vtonEnabled.intent).toBe("virtual_try_on");
    expect(vtonEnabled.reply).toContain("FASHN VTON v1.5");

    delete process.env.VTON_API_URL;
    const vtonDisabled = await handleDeterministicIntent({ message: "Can I try this outfit virtually?" });
    expect(vtonDisabled.reply).toContain("offline");
  });

  it("10-11. keeps order tracking user-scoped and answers return queries accurately", async () => {
    const unauthOrder = await handleDeterministicIntent({ message: "Where is my order?" });
    expect(unauthOrder.intent).toBe("order_tracking");
    expect(unauthOrder.reply).toContain("sign in");

    const returns = await handleDeterministicIntent({ message: "Return policy" });
    expect(returns.intent).toBe("return_policy");
    expect(returns.reply).toContain("7 calendar days");
  });

  it("12-17. strips Markdown headings, tables, SVG/HTML, image URLs, JSON and formats speech", () => {
    const messy = [
      "### Wardrobe Recommendation 😊",
      "---",
      "| Item | Price |",
      "| --- | --- |",
      "| Linen Shirt | ₹2,490 |",
      "![Shirt](http://localhost:3000/images/shirt.jpg)",
      '<svg width="10"><circle /></svg>',
      '<div class="x">Try the **Tailored Shirt** at http://localhost:3000/product/prod-2</div>',
      '```json\n{"foo": "bar"}\n```',
      "Available for ₹2,490 in sizes S/M.",
    ].join("\n");

    const clean = sanitizeAiReply(messy);
    expect(clean).not.toContain("###");
    expect(clean).not.toContain("---");
    expect(clean).not.toContain("**");
    expect(clean).not.toContain("<svg");
    expect(clean).not.toContain("<div");
    expect(clean).not.toContain("http://localhost");
    expect(clean).not.toContain("![Shirt]");
    expect(clean).toContain("Wardrobe Recommendation");
    expect(clean).toContain("₹2,490");

    const speech = sanitizeForSpeech("Try **Silk Kurta** at ₹2,490 in S/M.");
    expect(speech).toBe("Try Silk Kurta at 2,490 rupees in S or M.");

    const rawSvgReply = sanitizeAiReply("Here is an icon:\n<svg viewBox=\"0 0 24 24\"><path d=\"M0 0\"/></svg>\nsvg\n```svg\n<circle/>\n```");
    expect(rawSvgReply).not.toMatch(/\bsvg\b/i);
    expect(rawSvgReply).not.toContain("<path");

    expect(classifyCustomerIntent("How does Try Now work?").intent).toBe("virtual_try_on");
  });

  it("18. handles network/Groq failure gracefully without leaking raw error stacks or headers", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const sensitiveErr = new Error(
      "connect ETIMEDOUT Authorization: Bearer gsk_super_secret_value"
    ) as Error & {
      status: number;
      code: string;
      headers: Record<string, string>;
      request: { headers: Record<string, string> };
    };
    sensitiveErr.status = 502;
    sensitiveErr.code = "ETIMEDOUT";
    sensitiveErr.headers = { authorization: "Bearer gsk_super_secret_header" };
    sensitiveErr.request = { headers: { authorization: "Bearer gsk_super_secret_req" } };

    mockCreateGroqCompletion.mockRejectedValue(sensitiveErr);
    const req = new NextRequest("http://localhost:3000/api/assistant", {
      method: "POST",
      body: JSON.stringify({
        messages: [{ role: "user", content: "What fabric breathes best in humid weather?" }],
      }),
    });
    const res = await assistantPost(req);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.reply).toContain("having trouble connecting");
    expect(json.reply).not.toContain("ETIMEDOUT");

    expect(warnSpy).toHaveBeenCalledTimes(1);
    const [logLabel, logPayload] = warnSpy.mock.calls[0];
    expect(logLabel).toContain("[assistant]");
    expect(logPayload).toMatchObject({
      endpoint: "/api/assistant",
      name: "Error",
      status: 502,
      code: "ETIMEDOUT",
    });
    expect(logPayload).not.toHaveProperty("headers");
    expect(logPayload).not.toHaveProperty("request");
    const serialized = JSON.stringify(logPayload);
    expect(serialized).not.toContain("gsk_super_secret");
    expect(serialized).not.toContain("What fabric breathes best");
    expect(serialized).toContain("[REDACTED]");
    warnSpy.mockRestore();
  });
});

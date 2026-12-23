import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import Groq from "groq-sdk";
import { createGroqCompletionWithFallback } from "@/lib/ai/groq-client";
import { getSafeErrorLogFields } from "@/lib/ai/error-log";
import { queryCatalogProducts } from "@/lib/catalog/repository";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { logAiUsage } from "@/lib/ai/usage-logger";

const aiSearchBodySchema = z.object({
  query: z.string().trim().min(1, "Query string is required").max(200),
});

const aiFiltersSchema = z.object({
  query: z.string().optional(),
  category: z.string().optional(),
  subcategory: z.string().optional(),
  gender: z.string().optional(),
  colors: z.array(z.string()).optional(),
  occasion: z.string().optional(),
  minPriceInRupees: z.number().nonnegative().optional(),
  maxPriceInRupees: z.number().positive().optional(),
  sort: z.enum(["relevance", "newest", "price_asc", "price_desc"]).optional(),
});

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const startMs = Date.now();
  let model = process.env.NEXT_PUBLIC_GROQ_MODEL || "openai/gpt-oss-120b";

  try {
    const rateLimit = await checkAiRateLimit(req, "ai_search");
    if (!rateLimit.success) {
      await logAiUsage({ endpoint: "/api/ai-search", model, status: "rate_limited" });
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many search requests. Please wait a moment."
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const bodyValidation = aiSearchBodySchema.safeParse(rawBody);
    if (!bodyValidation.success) {
      return NextResponse.json({ error: "Query string is required" }, { status: 400 });
    }

    const cleanQuery = bodyValidation.data.query;
    const apiKey = process.env.GROQ_API_KEY;
    let aiFilters: z.infer<typeof aiFiltersSchema> = {};
    let usedGroq = false;

    if (apiKey && !apiKey.startsWith("gsk_placeholder")) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      try {
        const groq = new Groq({ apiKey });

        const { completion: response, modelUsed } = await createGroqCompletionWithFallback(
          groq,
          {
            temperature: 0,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content: `You are an AI fashion search query parser for StitchFits India.
Extract search filters from the user query. Output strictly JSON with these keys:
{
  "query": "extracted keywords",
  "category": "Tops|Shirts|T-Shirts|Trousers|Skirts|Dresses|Sweaters|Outerwear|Accessories|Footwear",
  "subcategory": "string or null",
  "gender": "Women|Men|Unisex",
  "colors": ["color1"],
  "occasion": "Festive|Office|Date night|Travel|Casual|Party",
  "minPriceInRupees": number or null,
  "maxPriceInRupees": number or null,
  "sort": "relevance|newest|price_asc|price_desc"
}`,
              },
              {
                role: "user",
                content: cleanQuery,
              },
            ],
          },
          controller.signal
        );
        model = modelUsed;

        const rawContent = response.choices[0]?.message?.content || "{}";
        const cleaned = rawContent
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/, "")
          .replace(/```\s*$/, "")
          .trim();

        const parsed = JSON.parse(cleaned);
        const validated = aiFiltersSchema.safeParse(parsed);
        if (validated.success) {
          aiFilters = validated.data;
          usedGroq = true;
        }
      } catch (err) {
        console.warn("[ai-search] Groq parsing failed or timed out, using regex fallback:", {
          endpoint: "/api/ai-search",
          model,
          ...getSafeErrorLogFields(err),
        });
      } finally {
        clearTimeout(timeoutId);
      }
    }

    if (!usedGroq) {
      const lower = cleanQuery.toLowerCase();
      if (lower.includes("skirt")) aiFilters.category = "Skirts";
      if (lower.includes("shirt")) aiFilters.category = "Shirts";
      if (lower.includes("t-shirt") || lower.includes("tee")) aiFilters.category = "T-Shirts";
      if (lower.includes("dress")) aiFilters.category = "Dresses";
      if (lower.includes("trouser") || lower.includes("pant")) aiFilters.category = "Trousers";
      if (lower.includes("blazer") || lower.includes("jacket") || lower.includes("overshirt")) {
        aiFilters.category = "Outerwear";
      }
      if (lower.includes("sweater") || lower.includes("knit")) aiFilters.category = "Sweaters";
      if (lower.includes("tote") || lower.includes("bag")) aiFilters.category = "Accessories";
      if (lower.includes("shoe") || lower.includes("sneaker") || lower.includes("loafer")) {
        aiFilters.category = "Footwear";
      }
      if (lower.includes("wedding") || lower.includes("festive")) aiFilters.occasion = "Festive";
      if (lower.includes("office") || lower.includes("formal")) aiFilters.occasion = "Office";
      if (lower.includes("women")) aiFilters.gender = "Women";
      else if (lower.includes("men")) aiFilters.gender = "Men";

      const priceMatch = lower.match(/(?:under|below|less than|upto|₹)\s*(\d+)/i);
      if (priceMatch) {
        const parsedPrice = parseInt(priceMatch[1], 10);
        if (Number.isFinite(parsedPrice) && parsedPrice > 0) {
          aiFilters.maxPriceInRupees = parsedPrice;
        }
      }
    }

    const { products } = await queryCatalogProducts({
      q: aiFilters.query || undefined,
      category: aiFilters.category,
      gender: aiFilters.gender,
      occasion: aiFilters.occasion,
      color: aiFilters.colors?.[0],
      minPriceInRupees: aiFilters.minPriceInRupees,
      maxPriceInRupees: aiFilters.maxPriceInRupees,
      sort: aiFilters.sort || "relevance",
      limit: 24,
    });

    let finalProducts = products;
    if (finalProducts.length === 0) {
      const keywordFallback = await queryCatalogProducts({
        q: cleanQuery,
        limit: 12,
      });
      finalProducts = keywordFallback.products;
    }

    if (finalProducts.length === 0) {
      const topCatalog = await queryCatalogProducts({ sort: "popularity", limit: 4 });
      finalProducts = topCatalog.products;
    }

    await logAiUsage({
      endpoint: "/api/ai-search",
      model,
      status: usedGroq ? "success" : "fallback",
      latencyMs: Date.now() - startMs,
    });

    return NextResponse.json({
      products: finalProducts,
      aiFilters,
    });
  } catch (err) {
    console.error("[ai-search] API error:", getSafeErrorLogFields(err));
    await logAiUsage({
      endpoint: "/api/ai-search",
      model,
      status: "error",
      latencyMs: Date.now() - startMs,
    });
    return NextResponse.json({ error: "AI search failed" }, { status: 500 });
  }
}

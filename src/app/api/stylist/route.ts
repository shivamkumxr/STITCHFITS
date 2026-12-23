import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";
import { createGroqCompletionWithFallback } from "@/lib/ai/groq-client";
import { getSafeErrorLogFields } from "@/lib/ai/error-log";
import { createClient } from "@/lib/supabase/server";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import {
  stylistQuizSchema,
  groqStylistRankingSchema,
  type StylistQuizInput,
} from "@/lib/validations/stylist";
import {
  generateCandidateCombinations,
  type StylistCandidate,
} from "@/lib/stylist/color-rules";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { normalizeProductRow } from "@/lib/catalog/repository";
import { logAiUsage } from "@/lib/ai/usage-logger";
import type { Product } from "@/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkAiRateLimit(req, "stylist");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many styling requests. Please wait a minute before retrying."
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parseResult = stylistQuizSchema.safeParse(rawBody);

    if (!parseResult.success) {
      return NextResponse.json(
        { error: "Invalid quiz answers", details: parseResult.error.format() },
        { status: 400 }
      );
    }

    const quiz: StylistQuizInput = parseResult.data;
    const budgetInPaise = quiz.budget * 100;

    // STEP 2: Rule-based filter (Postgres, no AI)
    let filteredProducts: Product[] = [];
    let dbErrorMsg: string | null = null;
    try {
      const supabase = await createClient();
      let query = supabase
        .from("products")
        .select("*")
        .eq("is_available", true)
        .lte("price", budgetInPaise);

      if (quiz.gender !== "Unisex") {
        query = query.in("gender", [quiz.gender, "Unisex"]);
      }

      const { data: dbProducts, error: dbError } = await query;
      if (!dbError && dbProducts && dbProducts.length > 0) {
        const pool = dbProducts.map((row) =>
          normalizeProductRow(row as Record<string, unknown>)
        );
        const targeted = pool.filter((p) => {
          const occMatch =
            p.occasion?.toLowerCase() === quiz.occasion.toLowerCase() ||
            p.tags?.some((t) => t.toLowerCase() === quiz.occasion.toLowerCase());
          const styleMatch = p.tags?.some(
            (t) => t.toLowerCase() === quiz.stylePreference.toLowerCase()
          );
          return occMatch || styleMatch;
        });
        filteredProducts = targeted.length >= 6 ? targeted : pool;
      } else if (dbError) {
        dbErrorMsg = dbError.message;
      }
    } catch (e) {
      dbErrorMsg = e instanceof Error ? e.message : "Unknown error";
    }

    // Local deterministic filtering fallback
    if (filteredProducts.length === 0) {
      console.warn(
        "Stylist fallback triggered: No products returned from DB query or DB unavailable.",
        dbErrorMsg ? `Reason: ${dbErrorMsg}` : ""
      );
      filteredProducts = ALL_SAMPLE_PRODUCTS.filter((p) => {
        // Availability & budget
        if (!p.is_available) return false;
        if (p.price > budgetInPaise) return false;

        // Gender filter
        if (
          quiz.gender !== "Unisex" &&
          p.gender &&
          p.gender.toLowerCase() !== quiz.gender.toLowerCase() &&
          p.gender.toLowerCase() !== "unisex"
        ) {
          return false;
        }

        // Size filter if sizes are defined
        if (p.sizes && p.sizes.length > 0 && !p.sizes.includes(quiz.size)) {
          // Allow flexible sizing if candidate pool is strict, but prefer matches
        }

        return true;
      });

      // Filter by occasion or style preference matches
      const targeted = filteredProducts.filter((p) => {
        const occMatch =
          p.occasion?.toLowerCase() === quiz.occasion.toLowerCase() ||
          p.tags?.some((t) => t.toLowerCase() === quiz.occasion.toLowerCase());
        const styleMatch = p.tags?.some(
          (t) => t.toLowerCase() === quiz.stylePreference.toLowerCase()
        );
        return occMatch || styleMatch;
      });

      // If targeted pool is sufficient, use it; otherwise use full filtered pool to guarantee candidates
      if (targeted.length >= 8) {
        filteredProducts = targeted;
      }
    }

    // Safety fallback: ensure at least some products exist within budget
    if (filteredProducts.length === 0) {
      filteredProducts = ALL_SAMPLE_PRODUCTS.filter((p) => p.price <= budgetInPaise);
      if (filteredProducts.length === 0) {
        filteredProducts = [...ALL_SAMPLE_PRODUCTS];
      }
    }

    // STEP 3: Deterministic grouping (code, no AI)
    // Produces 15–30 candidate combinations using fixed color-pairing rules
    const candidates = generateCandidateCombinations(filteredProducts, budgetInPaise);

    // Map candidates to lookup dictionary for validation & UI hydration
    const candidateMap = new Map<string, StylistCandidate>();
    const productMap = new Map<string, Product>();

    for (const p of filteredProducts) {
      productMap.set(p.id, p);
    }
    for (const c of candidates) {
      candidateMap.set(c.id, c);
      if (!productMap.has(c.productId)) {
        const found = ALL_SAMPLE_PRODUCTS.find((p) => p.id === c.productId);
        if (found) productMap.set(found.id, found);
      }
    }

    // Fallback builder (Step 5): top picks by popularity score
    const buildFallbackPicks = () => {
      const topCandidates = [...candidates]
        .sort((a, b) => b.popularityScore - a.popularityScore)
        .slice(0, 6);

      return topCandidates.map((cand) => {
        const prod = productMap.get(cand.productId) || ALL_SAMPLE_PRODUCTS[0];
        return {
          product: prod,
          title: cand.title,
          price: prod.price,
          reason: "Matches your picks", // Strictly non-AI fallback text
        };
      });
    };

    // STEP 4: Groq ranking (the only AI step)
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey.startsWith("gsk_placeholder")) {
      return NextResponse.json({
        recommendations: buildFallbackPicks(),
      });
    }

    try {
      const groq = new Groq({ apiKey });

      // Send ONLY the candidate list (15–30 items), not the full catalog
      const candidatePayload = candidates.map((c) => ({
        candidateId: c.id,
        productId: c.productId,
        title: c.title,
        brand: c.brand,
        priceINR: c.priceInRupees,
        color: c.color,
        category: c.category,
        occasion: c.occasion,
        pairing: c.pairingDescription,
      }));

      const prompt = `User Quiz:
- Occasion: ${quiz.occasion}
- Budget: ₹${quiz.budget}
- Gender: ${quiz.gender}
- Style Preference: ${quiz.stylePreference}
- Size: ${quiz.size}

Candidate combinations (choose exactly 4 to 6):
${JSON.stringify(candidatePayload, null, 2)}`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000);

      let completion;
      let modelUsed = process.env.NEXT_PUBLIC_GROQ_MODEL || "openai/gpt-oss-120b";
      try {
        const result = await createGroqCompletionWithFallback(
          groq,
          {
            temperature: 0.2,
            response_format: { type: "json_object" },
            messages: [
              {
                role: "system",
                content: `You are an AI Stylist for StitchFits India.
Your task: Select and rank the top 4 to 6 looks from the provided candidate combinations that best suit the user's quiz answers.
Output strictly JSON matching this schema:
{
  "recommendations": [
    {
      "candidateId": "matching candidateId string",
      "productId": "matching productId string",
      "reason": "Single short one-line reason (under 90 chars) explaining why it fits the occasion and style."
    }
  ]
}
RULES:
1. ONLY select items from the provided candidate list. Never hallucinate product IDs.
2. Return between 4 and 6 recommendations.
3. Every reason must be one concise sentence.`,
              },
              {
                role: "user",
                content: prompt,
              },
            ],
          },
          controller.signal
        );
        completion = result.completion;
        modelUsed = result.modelUsed;
      } finally {
        clearTimeout(timeoutId);
      }

      const rawContent = completion.choices[0]?.message?.content || "{}";
      let parsedJson: unknown = {};
      try {
        const cleaned = rawContent
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/, "")
          .replace(/```\s*$/, "")
          .trim();
        parsedJson = JSON.parse(cleaned);
      } catch {
        console.warn("Groq JSON parsing failed, using fallback");
        return NextResponse.json({ recommendations: buildFallbackPicks() });
      }

      const validation = groqStylistRankingSchema.safeParse(parsedJson);

      if (!validation.success) {
        console.warn("Groq ranking validation failed, using fallback:", validation.error.format());
        return NextResponse.json({ recommendations: buildFallbackPicks() });
      }

      // Validate every productId against candidate set to prevent hallucinations
      const validPicks = validation.data.recommendations
        .filter((rec) => productMap.has(rec.productId))
        .map((rec) => {
          const prod = productMap.get(rec.productId)!;
          const cand = rec.candidateId ? candidateMap.get(rec.candidateId) : undefined;
          return {
            product: prod,
            title: cand?.title || prod.title,
            price: prod.price,
            reason: rec.reason.trim() || "Matches your picks",
          };
        });

      if (validPicks.length < 4) {
        // If too many hallucinated IDs, gracefully use fallback
        return NextResponse.json({ recommendations: buildFallbackPicks() });
      }

      await logAiUsage({
        endpoint: "/api/stylist",
        model: modelUsed,
        status: "success",
      });

      return NextResponse.json({
        recommendations: validPicks.slice(0, 6),
      });
    } catch (groqErr) {
      console.warn("[stylist] Groq AI stylist call failed, returning fallback:", {
        endpoint: "/api/stylist",
        ...getSafeErrorLogFields(groqErr),
      });
      return NextResponse.json({
        recommendations: buildFallbackPicks(),
      });
    }
  } catch (err) {
    console.error("[stylist] API error:", getSafeErrorLogFields(err));
    return NextResponse.json(
      { error: "Failed to generate styling recommendations" },
      { status: 500 }
    );
  }
}

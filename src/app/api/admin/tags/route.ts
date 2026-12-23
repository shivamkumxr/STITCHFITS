import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import Groq from "groq-sdk";
import { createGroqCompletionWithFallback } from "@/lib/ai/groq-client";
import { getSafeErrorLogFields } from "@/lib/ai/error-log";
import { createClient } from "@/lib/supabase/server";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { logAiUsage } from "@/lib/ai/usage-logger";

export const dynamic = "force-dynamic";

const adminTagRequestSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(120),
  category: z.string().trim().max(60).optional().default(""),
  description: z.string().trim().max(1000).optional().default(""),
});

export async function POST(req: NextRequest) {
  try {
    // SEC-01: Route-level auth and admin role verification
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || !profile || profile.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Admin privileges required" },
        { status: 403 }
      );
    }

    const rateLimit = await checkAiRateLimit(req, "admin_tags");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Rate limit exceeded for tag generation. Please wait a moment."
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsedBody = adminTagRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const { title, category, description } = parsedBody.data;
    const defaultTags = ["minimal", "editorial", "contemporary", "curated", "premium"];
    if (category) defaultTags.push(category.toLowerCase());

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey || apiKey.startsWith("gsk_placeholder")) {
      return NextResponse.json({ tags: defaultTags });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const groq = new Groq({ apiKey });

      const { completion, modelUsed } = await createGroqCompletionWithFallback(
        groq,
        {
          temperature: 0.3,
          messages: [
            {
              role: "system",
              content:
                "You are a fashion cataloguing assistant for StitchFits. Generate 5 to 8 concise, lowercase fashion tags (comma-separated, no hashtag, no punctuation) describing style, silhouette, occasion, fabric, and aesthetics.",
            },
            {
              role: "user",
              content: `Title: ${title}\nCategory: ${category || "Apparel"}\nDescription: ${description || ""}`,
            },
          ],
        },
        controller.signal
      );

      const raw = completion.choices[0]?.message?.content || "";
      const tags = raw
        .split(",")
        .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, ""))
        .filter((t) => t.length > 1 && t.length < 30)
        .slice(0, 8);

      await logAiUsage({
        userId: user.id,
        endpoint: "/api/admin/tags",
        model: modelUsed,
        status: "success",
      });

      return NextResponse.json({ tags: tags.length > 0 ? tags : defaultTags });
    } catch (groqErr) {
      console.warn("[admin/tags] Groq tag generation failed or timed out, returning fallback:", {
        endpoint: "/api/admin/tags",
        ...getSafeErrorLogFields(groqErr),
      });
      return NextResponse.json({ tags: defaultTags });
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (err) {
    console.error("[admin/tags] API error:", getSafeErrorLogFields(err));
    return NextResponse.json({ error: "Failed to generate tags" }, { status: 500 });
  }
}

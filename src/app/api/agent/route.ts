import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { runFashionAgent, type AgentHistoryTurn } from "@/lib/ai/agent";
import { logAiUsage } from "@/lib/ai/usage-logger";
import { getSafeErrorLogFields } from "@/lib/ai/error-log";
import { UUID_REGEX } from "@/lib/catalog/repository";
import type { UserPreferences } from "@/types";

export const dynamic = "force-dynamic";

const agentRequestSchema = z.object({
  message: z.string().trim().min(1, "Message is required").max(1000),
  sessionId: z.string().trim().optional().nullable(),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(1000),
      })
    )
    .max(12)
    .optional(),
});

export async function POST(req: NextRequest) {
  const startMs = Date.now();
  const modelName = process.env.NEXT_PUBLIC_GROQ_MODEL || "openai/gpt-oss-120b";

  try {
    const rateLimit = await checkAiRateLimit(req, "ai_agent");
    if (!rateLimit.success) {
      await logAiUsage({
        endpoint: "/api/agent",
        model: modelName,
        status: "rate_limited",
      });
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many stylist agent requests. Please wait a moment."
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = agentRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { message, sessionId: requestedSessionId, history: clientHistory } = parsed.data;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let activeSessionId: string | null = null;
    let persistedHistory: AgentHistoryTurn[] = clientHistory || [];
    let userPreferences: Partial<UserPreferences> | null = null;

    if (user) {
      // Load user preferences
      const { data: prefs } = await supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle();

      if (prefs) {
        userPreferences = prefs as Partial<UserPreferences>;
      }

      // Resolve or create stylist_session
      if (requestedSessionId && UUID_REGEX.test(requestedSessionId)) {
        const { data: existingSession } = await supabase
          .from("stylist_sessions")
          .select("id")
          .eq("id", requestedSessionId)
          .eq("user_id", user.id)
          .maybeSingle();

        if (existingSession?.id) {
          activeSessionId = existingSession.id;
          const { data: pastMessages } = await supabase
            .from("stylist_messages")
            .select("role, content")
            .eq("session_id", activeSessionId)
            .eq("user_id", user.id)
            .in("role", ["user", "assistant"])
            .order("created_at", { ascending: true })
            .limit(12);

          if (pastMessages && pastMessages.length > 0) {
            persistedHistory = pastMessages.map((m) => ({
              role: m.role === "assistant" ? "assistant" : "user",
              content: String(m.content),
            }));
          }
        }
      }

      if (!activeSessionId) {
        const { data: createdSession } = await supabase
          .from("stylist_sessions")
          .insert({
            user_id: user.id,
            title: message.slice(0, 60),
          })
          .select("id")
          .single();

        if (createdSession?.id) {
          activeSessionId = createdSession.id;
        }
      }
    }

    const result = await runFashionAgent({
      userMessage: message,
      history: persistedHistory,
      userPreferences,
      supabase,
      userId: user?.id ?? null,
    });

    if (user && activeSessionId) {
      const productUuids = result.products
        .map((p) => p.id)
        .filter((id) => UUID_REGEX.test(id));

      await supabase.from("stylist_messages").insert([
        {
          session_id: activeSessionId,
          user_id: user.id,
          role: "user",
          content: message,
          tool_calls: [],
          product_ids: [],
        },
        {
          session_id: activeSessionId,
          user_id: user.id,
          role: "assistant",
          content: result.reply,
          tool_calls: result.toolsUsed.map((name) => ({ name })),
          product_ids: productUuids,
        },
      ]);

      await supabase
        .from("stylist_sessions")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", activeSessionId)
        .eq("user_id", user.id);
    }

    await logAiUsage({
      userId: user?.id ?? null,
      endpoint: "/api/agent",
      model: result.model,
      status: result.usedFallback ? "fallback" : "success",
      latencyMs: Date.now() - startMs,
    });

    return NextResponse.json({
      sessionId: activeSessionId,
      reply: result.reply,
      products: result.products,
      outfitBundle: result.outfitBundle,
      pendingTryOn: result.pendingTryOn,
      toolsUsed: result.toolsUsed,
      usedFallback: result.usedFallback,
    });
  } catch (err) {
    console.error("[agent] API error:", getSafeErrorLogFields(err));
    await logAiUsage({
      endpoint: "/api/agent",
      model: modelName,
      status: "error",
      latencyMs: Date.now() - startMs,
    });
    return NextResponse.json(
      { error: "AI Fashion Agent failed to process request" },
      { status: 500 }
    );
  }
}

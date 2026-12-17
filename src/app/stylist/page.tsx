"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { StylistQuiz } from "@/components/stylist/StylistQuiz";
import {
  StylistResults,
  type StylistRecommendation,
} from "@/components/stylist/StylistResults";
import { StylistAgentChat } from "@/components/stylist/StylistAgentChat";
import type { StylistQuizInput } from "@/lib/validations/stylist";

function StylistContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";
  const initialPid = searchParams.get("pid") || "";
  const deepLinkPrompt =
    initialQuery && initialPid
      ? `${initialQuery} (product reference: ${initialPid})`
      : initialQuery || undefined;

  const [mode, setMode] = useState<"agent" | "quiz">(deepLinkPrompt ? "agent" : "quiz");
  const [recommendations, setRecommendations] = useState<StylistRecommendation[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleQuizSubmit = async (quizData: StylistQuizInput) => {
    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/stylist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(quizData),
      });

      if (!res.ok) {
        throw new Error("Failed to generate styling picks");
      }

      const data = await res.json();
      if (Array.isArray(data.recommendations) && data.recommendations.length > 0) {
        setRecommendations(data.recommendations);
      } else {
        throw new Error("No candidate matches found");
      }
    } catch {
      setError("Unable to complete styling recommendations. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetake = () => {
    setRecommendations(null);
    setError(null);
  };

  return (
    <div className="site-container py-10 sm:py-16 min-h-[70vh] space-y-8">
      <div className="max-w-2xl mx-auto text-center space-y-4">
        <h1 className="text-3xl sm:text-4xl font-normal text-[#141414] tracking-tight font-serif">
          AI Stylist
        </h1>
        <p className="text-xs sm:text-sm text-[#736D66] leading-relaxed">
          Chat with our tool-grounded AI Fashion Agent or take the 5-step Style Quiz for color-coordinated recommendations.
        </p>

        <div className="inline-flex p-1 rounded-full bg-[#F4F2EE] border border-[#E8E4DD]">
          <button
            type="button"
            onClick={() => setMode("quiz")}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
              mode === "quiz"
                ? "bg-[#141414] text-white"
                : "text-[#736D66] hover:text-[#141414]"
            }`}
          >
            Style Quiz
          </button>
          <button
            type="button"
            onClick={() => setMode("agent")}
            className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
              mode === "agent"
                ? "bg-[#141414] text-white"
                : "text-[#736D66] hover:text-[#141414]"
            }`}
          >
            AI Stylist Agent
          </button>
        </div>
      </div>

      {mode === "agent" ? (
        <StylistAgentChat initialPrompt={deepLinkPrompt} />
      ) : !recommendations ? (
        <div className="space-y-6">
          {error && (
            <div className="max-w-md mx-auto p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-center">
              {error}
            </div>
          )}
          <StylistQuiz onSubmit={handleQuizSubmit} isLoading={isLoading} />
        </div>
      ) : (
        <StylistResults recommendations={recommendations} onRetake={handleRetake} />
      )}
    </div>
  );
}

export default function StylistPage() {
  return (
    <Suspense
      fallback={
        <div className="site-container py-16 text-center text-xs text-[#736D66]">
          Loading AI Stylist...
        </div>
      }
    >
      <StylistContent />
    </Suspense>
  );
}

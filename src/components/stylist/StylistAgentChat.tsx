"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { Send, Sparkles, Plus, Camera, ExternalLink, History } from "lucide-react";
import { formatPrice, getSafeExternalUrl } from "@/lib/utils";
import { sanitizeAiReply } from "@/lib/ai/text-sanitizer";
import { supportsVirtualTryOnCategory } from "@/lib/vton/capabilities";
import type { Product } from "@/types";
import type { AgentOutfitBundle, PendingTryOnConfirmation } from "@/lib/ai/tools";

interface ChatTurn {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
  outfitBundle?: AgentOutfitBundle | null;
  pendingTryOn?: PendingTryOnConfirmation | null;
  toolsUsed?: string[];
}

interface SessionSummary {
  id: string;
  title: string;
  updated_at: string;
}

interface StylistAgentChatProps {
  initialPrompt?: string;
}

const STARTER_PROMPTS = [
  "Build an office outfit for men under ₹8,000",
  "Suggest a festive red dress with jewelry under ₹6,000",
  "Find breathable linen shirts and check available sizes",
  "Pair wide-leg trousers with a blazer for dinner",
];

export function StylistAgentChat({ initialPrompt }: StylistAgentChatProps) {
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: "assistant",
      content:
        "Tell me the occasion, your style preference, gender, and INR budget — I will search our live catalog, build coordinated outfits, check sizes, and prepare pieces for Virtual Try-On.",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const autoSubmittedRef = useRef(false);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/agent/sessions")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.sessions)) {
          setSessions(data.sessions);
        }
      })
      .catch(() => {});
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || isLoading || inFlightRef.current) return;

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userTurn: ChatTurn = { role: "user", content: text };
    const historySnapshot = messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .slice(-8)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, userTurn]);
    if (!textOverride) setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId: activeSessionId,
          history: historySnapshot,
        }),
        signal: controller.signal,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach AI Stylist");
      }

      if (data.sessionId && data.sessionId !== activeSessionId) {
        setActiveSessionId(data.sessionId);
        fetch("/api/agent/sessions")
          .then((r) => (r.ok ? r.json() : null))
          .then((s) => s?.sessions && setSessions(s.sessions))
          .catch(() => {});
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: sanitizeAiReply(data.reply),
          products: Array.isArray(data.products) ? data.products : [],
          outfitBundle: data.outfitBundle || null,
          pendingTryOn: data.pendingTryOn || null,
          toolsUsed: Array.isArray(data.toolsUsed) ? data.toolsUsed : [],
        },
      ]);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content:
              err instanceof Error
                ? err.message
                : "Something went wrong while contacting the AI Fashion Agent.",
          },
        ]);
      }
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (initialPrompt && !autoSubmittedRef.current) {
      autoSubmittedRef.current = true;
      void sendMessage(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const loadSession = async (sessionId: string) => {
    abortRef.current?.abort();
    setIsLoading(true);
    try {
      const res = await fetch(`/api/agent/sessions?sessionId=${encodeURIComponent(sessionId)}`);
      if (!res.ok) return;
      const data = await res.json();
      const productsById = (data.productsById || {}) as Record<string, Product>;
      const loaded: ChatTurn[] = (data.messages || [])
        .filter((m: { role: string }) => m.role === "user" || m.role === "assistant")
        .map((m: { role: "user" | "assistant"; content: string; product_ids?: string[] }) => ({
          role: m.role,
          content: m.role === "assistant" ? sanitizeAiReply(m.content) : m.content,
          products: (m.product_ids || [])
            .map((id) => productsById[id])
            .filter(Boolean),
        }));

      if (loaded.length > 0) {
        setActiveSessionId(sessionId);
        setMessages(loaded);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleNewChat = () => {
    abortRef.current?.abort();
    inFlightRef.current = false;
    setIsLoading(false);
    setActiveSessionId(null);
    setMessages([
      {
        role: "assistant",
        content:
          "Started a fresh styling session. Share your occasion, preferred colors, or budget in INR.",
      },
    ]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Sidebar: Saved Sessions */}
      <aside className="lg:col-span-3 bg-white border border-[#E8E4DD] rounded-2xl p-4 space-y-4 h-fit">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#141414]">
            <History className="w-3.5 h-3.5" />
            <span>Styling Sessions</span>
          </div>
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#141414] text-white text-[11px] font-medium hover:bg-[#2A2A2A] transition-colors"
          >
            <Plus className="w-3 h-3" />
            New
          </button>
        </div>

        {sessions.length === 0 ? (
          <p className="text-[11px] text-[#736D66] leading-relaxed">
            Sign in to persist and revisit your AI styling conversations.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-[320px] overflow-y-auto">
            {sessions.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => loadSession(s.id)}
                className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition-colors ${
                  activeSessionId === s.id
                    ? "bg-[#141414] text-white"
                    : "bg-[#FAFAF8] text-[#141414] hover:bg-[#F4F2EE]"
                }`}
              >
                {s.title}
              </button>
            ))}
          </div>
        )}
      </aside>

      {/* Main Chat Panel */}
      <div className="lg:col-span-9 bg-white border border-[#E8E4DD] rounded-2xl flex flex-col min-h-[420px] sm:min-h-[540px] max-h-[80dvh] sm:max-h-[75vh] overflow-hidden">
        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 bg-[#FAFAF8]">
          {messages.map((turn, idx) => (
            <div
              key={idx}
              className={`flex flex-col ${turn.role === "user" ? "items-end" : "items-start"} gap-3`}
            >
              <div
                className={`max-w-[85%] px-4 py-3 rounded-2xl text-xs sm:text-sm leading-relaxed whitespace-pre-wrap ${
                  turn.role === "user"
                    ? "bg-[#141414] text-white"
                    : "bg-white border border-[#E8E4DD] text-[#141414]"
                }`}
              >
                {turn.role === "assistant" ? sanitizeAiReply(turn.content) : turn.content}
              </div>

              {/* Outfit Bundle Summary */}
              {turn.outfitBundle && turn.outfitBundle.items.length > 0 && (
                <div className="w-full max-w-2xl bg-white border border-[#E8E4DD] rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#141414] uppercase tracking-wider text-[11px]">
                      Coordinated Outfit Total
                    </span>
                    <span className="font-semibold font-mono text-[#141414]">
                      {turn.outfitBundle.totalPriceFormatted}{" "}
                      <span className="text-[11px] font-normal text-[#736D66]">
                        (Budget: ₹{turn.outfitBundle.budgetINR.toLocaleString("en-IN")})
                      </span>
                    </span>
                  </div>
                </div>
              )}

              {/* Human-in-the-loop Try-On Confirmation */}
              {turn.pendingTryOn && (
                <div className="w-full max-w-md bg-[#F4F2EE] border border-[#E8E4DD] rounded-xl p-4 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider text-[#736D66] font-medium block">
                      Confirm Virtual Try-On
                    </span>
                    <p className="text-xs font-medium text-[#141414] mt-0.5">
                      {turn.pendingTryOn.title}
                    </p>
                  </div>
                  <Link
                    href={turn.pendingTryOn.tryOnPath}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium flex-shrink-0 transition-colors"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    Confirm &amp; Try On
                  </Link>
                </div>
              )}

              {/* Verified Catalog Products */}
              {turn.products && turn.products.length > 0 && (
                <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {turn.products.map((prod) => {
                    const img = prod.thumbnail_url || prod.image_urls[0] || "";
                    const buyUrl = getSafeExternalUrl(
                      prod.availablePlatforms?.[0]?.affiliateUrl || prod.affiliate_link
                    );
                    return (
                      <div
                        key={prod.id}
                        className="bg-white border border-[#E8E4DD] rounded-xl p-3 flex flex-col gap-2.5"
                      >
                        <div className="flex items-center gap-3">
                          <Link
                            href={`/product/${prod.slug || prod.id}`}
                            className="relative w-12 h-16 rounded-lg overflow-hidden bg-[#F4F2EE] flex-shrink-0"
                          >
                            {img && (
                              <Image src={img} alt={prod.title} fill sizes="48px" className="object-cover object-top" />
                            )}
                          </Link>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/product/${prod.slug || prod.id}`}
                              className="text-xs font-medium text-[#141414] line-clamp-1 hover:underline"
                            >
                              {prod.title}
                            </Link>
                            <p className="text-[11px] text-[#736D66]">{prod.brand}</p>
                            <p className="text-xs font-semibold font-mono text-[#141414] mt-0.5">
                              {formatPrice(prod.price)}
                            </p>
                          </div>
                        </div>

                        <div className={`grid gap-1.5 pt-2 border-t border-[#F4F2EE] ${supportsVirtualTryOnCategory(prod.category) ? "grid-cols-2" : "grid-cols-1"}`}>
                          {supportsVirtualTryOnCategory(prod.category) && (
                            <Link
                              href={`/try-on?productId=${encodeURIComponent(prod.slug || prod.id)}`}
                              prefetch={false}
                              className="py-1.5 px-2 text-center text-[11px] font-medium rounded-lg border border-[#E8E4DD] hover:border-[#141414] text-[#141414] transition-colors"
                            >
                              Try on
                            </Link>
                          )}
                          {buyUrl ? (
                            <a
                              href={buyUrl}
                              target="_blank"
                              rel="noopener noreferrer sponsored"
                              className="py-1.5 px-2 inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-lg bg-[#141414] hover:bg-[#2A2A2A] text-white transition-colors"
                            >
                              Shop <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          ) : (
                            <Link
                              href={`/product/${prod.slug || prod.id}`}
                              className="py-1.5 px-2 text-center text-[11px] font-medium rounded-lg bg-[#141414] text-white"
                            >
                              View details
                            </Link>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-[#736D66]">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>Searching catalog &amp; building styling recommendations...</span>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Starter Prompts */}
        <div className="px-4 py-2.5 border-t border-[#E8E4DD] bg-white flex gap-2 overflow-x-auto no-scrollbar">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendMessage(prompt)}
              className="px-3 py-1 rounded-full bg-[#F4F2EE] hover:bg-[#E8E4DD] text-[11px] text-[#141414] whitespace-nowrap transition-colors flex-shrink-0"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-4 border-t border-[#E8E4DD] bg-white flex items-center gap-2.5"
        >
          <input
            id="stylist-chat-input"
            name="stylistMessage"
            type="text"
            aria-label="Ask AI stylist"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask for outfits, sizes, price checks, or say 'try on'..."
            className="flex-1 px-4 py-2.5 rounded-full bg-[#FAFAF8] border border-[#E8E4DD] text-xs sm:text-sm text-[#141414] placeholder-[#8C867E] focus:outline-none focus:border-[#141414]"
          />
          <button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="px-4 py-2.5 rounded-full bg-[#141414] hover:bg-[#2A2A2A] disabled:opacity-40 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
          >
            <Send className="w-3.5 h-3.5" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { MessageSquare, X, Send, Mic, Volume2, VolumeX } from "lucide-react";
import { sanitizeAiReply, sanitizeForSpeech } from "@/lib/ai/text-sanitizer";
import { supportsVirtualTryOnCategory } from "@/lib/vton/capabilities";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

interface Message {
  role: "user" | "assistant";
  content: string;
  products?: Product[];
}

export function SupportAssistantWidget({ defaultOpen = false }: { defaultOpen?: boolean } = {}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content: "Hello! Welcome to STITCHFITS. What are you looking for today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceOutput, setVoiceOutput] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<{ abort: () => void } | null>(null);
  const inFlightRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const suggestionChips = [
    "Wedding & festive outfits",
    "Size guide & fit help",
    "How does Try Now work?",
    "Delivery & return policy",
  ];

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Cleanup speech synthesis, recognition, and in-flight requests on unmount
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch { }
      }
    };
  }, []);

  const speakText = (text: string) => {
    if (!voiceOutput || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const spoken = sanitizeForSpeech(text);
    if (!spoken) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.lang = "en-IN";
    window.speechSynthesis.speak(utterance);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const rawText = (textToSend ?? input).trim();
    if (!rawText || isLoading || inFlightRef.current) return;

    inFlightRef.current = true;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const userMessage: Message = { role: "user", content: rawText };
    const nextHistory = [...messages, userMessage].slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextHistory }),
        signal: controller.signal,
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        const serverError =
          data && typeof data.error === "string" && data.error.trim().length > 0
            ? data.error.trim()
            : `Assistant service returned HTTP ${response.status}.`;
        throw new Error(serverError);
      }

      const cleanReply = sanitizeAiReply(
        data?.reply,
        "How can I help with your STITCHFITS shopping today?"
      );

      const assistantMessage: Message = {
        role: "assistant",
        content: cleanReply,
        products: Array.isArray(data?.products) ? data.products : [],
      };

      setMessages((prev) => [...prev, assistantMessage]);
      speakText(cleanReply);
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        const messageText =
          err instanceof Error && err.message && !/failed to fetch|networkerror/i.test(err.message)
            ? err.message
            : "Could not reach the assistant endpoint. Please refresh or check that the STITCHFITS server is running.";
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            content: sanitizeAiReply(messageText),
          },
        ]);
      }
    } finally {
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleVoiceInput = () => {
    if (typeof window === "undefined") return;

    interface IWindow extends Window {
      SpeechRecognition?: new () => ISpeechRecognition;
      webkitSpeechRecognition?: new () => ISpeechRecognition;
    }

    interface ISpeechRecognition {
      lang: string;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (event: { results: Array<Array<{ transcript: string }>> }) => void;
      start: () => void;
      abort: () => void;
    }

    const customWindow = window as unknown as IWindow;
    const RecognitionConstructor =
      customWindow.SpeechRecognition || customWindow.webkitSpeechRecognition;

    if (!RecognitionConstructor) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Voice input is not supported in this browser. Please type your question.",
        },
      ]);
      return;
    }

    try {
      const recognition = new RecognitionConstructor();
      recognitionRef.current = recognition;
      recognition.lang = "en-IN";
      recognition.interimResults = false;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };
      recognition.onerror = () => {
        setIsListening(false);
        recognitionRef.current = null;
      };

      recognition.onresult = (event: { results: Array<Array<{ transcript: string }>> }) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInput(transcript);
          void handleSendMessage(transcript);
        }
      };

      recognition.start();
    } catch {
      setIsListening(false);
      recognitionRef.current = null;
    }
  };

  return (
    <div className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40">
      {/* Floating Toggle Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2.5 sm:px-4 sm:py-3 bg-[#141414] text-white text-xs font-medium rounded-full shadow-lg hover:bg-[#2A2A2A] transition-colors"
          aria-label="Ask support"
        >
          <MessageSquare className="w-4 h-4" />
          <span className="hidden sm:inline">Ask support</span>
          <span className="sm:hidden">Help</span>
        </button>
      )}

      {/* Chat Window */}
      {isOpen && (
        <div className="w-[calc(100vw-2rem)] max-w-[380px] h-[min(500px,78dvh)] bg-white border border-[#E8E4DD] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="p-4 bg-[#141414] text-white flex items-center justify-between">
            <div>
              <h3 className="text-xs font-medium uppercase tracking-wider">
                STITCHFITS Assistant
              </h3>
              <p className="text-[11px] text-[#A09B96] mt-0.5">
                Styling, sizing &amp; order help
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const nextVoice = !voiceOutput;
                  setVoiceOutput(nextVoice);
                  if (!nextVoice && typeof window !== "undefined" && "speechSynthesis" in window) {
                    window.speechSynthesis.cancel();
                  }
                }}
                className="p-1.5 hover:bg-[#2A2A2A] rounded-md text-[#A09B96] hover:text-white transition-colors"
                title={voiceOutput ? "Voice output enabled" : "Voice output muted"}
                aria-label={voiceOutput ? "Mute voice output" : "Enable voice output"}
              >
                {voiceOutput ? (
                  <Volume2 className="w-4 h-4 text-[#C9A84C]" />
                ) : (
                  <VolumeX className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setIsOpen(false);
                }}
                aria-label="Close assistant"
                className="p-1.5 hover:bg-[#2A2A2A] rounded-md text-[#A09B96] hover:text-white transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FAFAF8]">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"} gap-2`}
              >
                <div
                  className={`max-w-[85%] px-3.5 py-2.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${m.role === "user"
                    ? "bg-[#141414] text-white"
                    : "bg-white border border-[#E8E4DD] text-[#141414]"
                    }`}
                >
                  {m.role === "assistant" ? sanitizeAiReply(m.content) : m.content}
                </div>

                {/* Catalog Product Cards (separate from conversational text) */}
                {m.role === "assistant" && m.products && m.products.length > 0 && (
                  <div className="w-full space-y-2 max-w-[92%]">
                    {m.products.slice(0, 3).map((prod) => {
                      const img = prod.thumbnail_url || prod.image_urls?.[0] || "";
                      return (
                        <div
                          key={prod.id}
                          className="bg-white border border-[#E8E4DD] rounded-xl p-2.5 flex items-center gap-2.5"
                        >
                          <Link
                            href={`/product/${prod.slug || prod.id}`}
                            className="relative w-11 h-14 rounded-lg overflow-hidden bg-[#F4F2EE] flex-shrink-0"
                          >
                            {img && (
                              <Image src={img} alt={prod.title} fill sizes="44px" className="object-cover object-top" />
                            )}
                          </Link>
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/product/${prod.slug || prod.id}`}
                              className="text-xs font-medium text-[#141414] line-clamp-1 hover:underline"
                            >
                              {prod.title}
                            </Link>
                            <p className="text-[11px] font-mono text-[#141414] mt-0.5">
                              {formatPrice(prod.price)}
                            </p>
                          </div>
                          {supportsVirtualTryOnCategory(prod.category) ? (
                            <Link
                              href={`/try-on?productId=${encodeURIComponent(prod.slug || prod.id)}`}
                              prefetch={false}
                              className="px-2.5 py-1 rounded-lg border border-[#E8E4DD] hover:border-[#141414] text-[10px] font-medium text-[#141414] flex-shrink-0 transition-colors"
                            >
                              Try on
                            </Link>
                          ) : (
                            <Link
                              href={`/product/${prod.slug || prod.id}`}
                              className="px-2.5 py-1 rounded-lg border border-[#E8E4DD] hover:border-[#141414] text-[10px] font-medium text-[#141414] flex-shrink-0 transition-colors"
                            >
                              Details
                            </Link>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex justify-start">
                <div className="bg-white border border-[#E8E4DD] px-3.5 py-2.5 rounded-xl text-xs text-[#736D66] flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-[#736D66] rounded-full animate-pulse" />
                  <span className="w-1.5 h-1.5 bg-[#736D66] rounded-full animate-pulse delay-150" />
                  <span className="w-1.5 h-1.5 bg-[#736D66] rounded-full animate-pulse delay-300" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick Replies — independent wrapped buttons with clear spacing */}
          <div
            role="group"
            aria-label="Quick replies"
            className="px-4 py-2.5 bg-white border-t border-[#E8E4DD] flex flex-wrap gap-2"
          >
            {suggestionChips.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void handleSendMessage(chip)}
                disabled={isLoading}
                className="px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#F4F2EE] border border-[#E8E4DD] hover:bg-[#E8E4DD] hover:border-[#141414] disabled:opacity-50 text-[#141414] transition-colors"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Box */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendMessage();
            }}
            className="p-3 bg-white border-t border-[#E8E4DD] flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleVoiceInput}
              className={`p-2 rounded-full transition-colors ${isListening
                ? "bg-red-500 text-white animate-pulse"
                : "bg-[#F4F2EE] text-[#736D66] hover:text-[#141414]"
                }`}
              title="Speak message"
              aria-label="Speak message"
            >
              <Mic className="w-3.5 h-3.5" />
            </button>

            <input
              id="assistant-chat-input"
              name="assistantMessage"
              type="text"
              aria-label="Ask support assistant"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about size, outfits, orders, or try-on..."
              className="flex-1 px-3 py-2 text-xs bg-[#F4F2EE] border-0 rounded-full text-[#141414] placeholder-[#8C867E] focus:outline-none focus:ring-1 focus:ring-[#141414]"
            />

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
              className="p-2 bg-[#141414] text-white disabled:opacity-40 rounded-full hover:bg-[#2A2A2A] transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

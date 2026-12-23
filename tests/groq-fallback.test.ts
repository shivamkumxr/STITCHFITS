import { describe, it, expect, vi, beforeEach } from "vitest";
import type Groq from "groq-sdk";
import {
  createGroqCompletionWithFallback,
  GroqRateLimitError,
  isGroqRateLimitError,
  parseRetryAfterMs,
  resetRejectedGroqModelsForTests,
} from "@/lib/ai/groq-client";

function makeRateLimitError(retryAfter?: string, status = 429) {
  const err = new Error(`Request failed with status ${status}: rate_limit_exceeded`) as Error & {
    status: number;
    code: string;
    headers?: Headers;
  };
  err.status = status;
  err.code = "rate_limit_exceeded";
  if (retryAfter !== undefined) {
    err.headers = new Headers({ "retry-after": retryAfter });
  }
  return err;
}

function makeFakeCompletion(text = "ok") {
  return {
    id: "chatcmpl-test",
    object: "chat.completion",
    created: 0,
    model: "test",
    choices: [{ index: 0, message: { role: "assistant", content: text }, finish_reason: "stop" }],
  };
}

describe("Groq HTTP 429 rate-limit fallback", () => {
  beforeEach(() => {
    resetRejectedGroqModelsForTests();
    process.env.NEXT_PUBLIC_GROQ_MODEL = "openai/gpt-oss-120b";
  });

  it("detects 429 status/codes and parses Retry-After seconds cleanly", () => {
    expect(isGroqRateLimitError(makeRateLimitError("3"))).toBe(true);
    expect(isGroqRateLimitError(new Error("connect ETIMEDOUT"))).toBe(false);
    expect(parseRetryAfterMs(makeRateLimitError("2"))).toBe(2000);
    expect(parseRetryAfterMs(makeRateLimitError("0"))).toBe(0);
    expect(parseRetryAfterMs(makeRateLimitError())).toBeNull();
  });

  it("falls back to openai/gpt-oss-20b immediately when primary returns 429 without Retry-After", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn(async ({ model }: { model: string }) => {
      if (model === "openai/gpt-oss-120b") throw makeRateLimitError();
      return makeFakeCompletion("from-20b");
    });

    const result = await createGroqCompletionWithFallback(
      { chat: { completions: { create } } } as unknown as Groq,
      { messages: [{ role: "user", content: "hi" }] }
    );

    expect(result.modelUsed).toBe("openai/gpt-oss-20b");
    expect(create.mock.calls.map((c) => c[0].model)).toEqual([
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
    ]);
    warnSpy.mockRestore();
  });

  it("falls back across both secondary free-tier models to qwen/qwen3.8-27b", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn(async ({ model }: { model: string }) => {
      if (model === "openai/gpt-oss-120b" || model === "openai/gpt-oss-20b") {
        throw makeRateLimitError("60"); // >2s skips sleep and moves immediately
      }
      return makeFakeCompletion("from-qwen");
    });

    const result = await createGroqCompletionWithFallback(
      { chat: { completions: { create } } } as unknown as Groq,
      { messages: [{ role: "user", content: "hi" }] }
    );

    expect(result.modelUsed).toBe("qwen/qwen3.8-27b");
    expect(create.mock.calls.map((c) => c[0].model)).toEqual([
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "qwen/qwen3.8-27b",
    ]);
    warnSpy.mockRestore();
  });

  it("performs one bounded retry on primary when Retry-After <= 2s", async () => {
    let calls = 0;
    const create = vi.fn(async () => {
      calls += 1;
      if (calls === 1) throw makeRateLimitError("0");
      return makeFakeCompletion("retried-ok");
    });

    const result = await createGroqCompletionWithFallback(
      { chat: { completions: { create } } } as unknown as Groq,
      { messages: [{ role: "user", content: "hi" }] }
    );

    expect(result.modelUsed).toBe("openai/gpt-oss-120b");
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("throws GroqRateLimitError (429) when all free models are exhausted without poisoning rejectedModels", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn<() => Promise<ReturnType<typeof makeFakeCompletion>>>(async () => {
      throw makeRateLimitError("30");
    });

    await expect(
      createGroqCompletionWithFallback(
        { chat: { completions: { create } } } as unknown as Groq,
        { messages: [{ role: "user", content: "hi" }] }
      )
    ).rejects.toBeInstanceOf(GroqRateLimitError);

    // Subsequent call still tries the primary model (429 is transient, not permanent)
    create.mockResolvedValueOnce(makeFakeCompletion("recovered"));
    const recovered = await createGroqCompletionWithFallback(
      { chat: { completions: { create } } } as unknown as Groq,
      { messages: [{ role: "user", content: "hi" }] }
    );
    expect(recovered.modelUsed).toBe("openai/gpt-oss-120b");
    warnSpy.mockRestore();
  });

  it("tracks the maximum Retry-After across models when a later model returns a shorter delay after 60s", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn(async ({ model }: { model: string }) => {
      if (model === "openai/gpt-oss-120b") throw makeRateLimitError("60");
      if (model === "openai/gpt-oss-20b") throw makeRateLimitError("5");
      throw makeRateLimitError();
    });

    await expect(
      createGroqCompletionWithFallback(
        { chat: { completions: { create } } } as unknown as Groq,
        { messages: [{ role: "user", content: "hi" }] }
      )
    ).rejects.toMatchObject({
      name: "GroqRateLimitError",
      status: 429,
      retryAfterSeconds: 60,
    });
    warnSpy.mockRestore();
  });

  it("tracks the maximum Retry-After across ascending and descending delays", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn(async ({ model }: { model: string }) => {
      if (model === "openai/gpt-oss-120b") throw makeRateLimitError("5");
      if (model === "openai/gpt-oss-20b") throw makeRateLimitError("45");
      throw makeRateLimitError("10");
    });

    await expect(
      createGroqCompletionWithFallback(
        { chat: { completions: { create } } } as unknown as Groq,
        { messages: [{ role: "user", content: "hi" }] }
      )
    ).rejects.toMatchObject({
      name: "GroqRateLimitError",
      status: 429,
      retryAfterSeconds: 45,
    });
    warnSpy.mockRestore();
  });

  it("defaults Retry-After to 60s when no failed model provides a Retry-After header", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const create = vi.fn(async () => {
      throw makeRateLimitError();
    });

    await expect(
      createGroqCompletionWithFallback(
        { chat: { completions: { create } } } as unknown as Groq,
        { messages: [{ role: "user", content: "hi" }] }
      )
    ).rejects.toMatchObject({
      name: "GroqRateLimitError",
      status: 429,
      retryAfterSeconds: 60,
    });
    warnSpy.mockRestore();
  });

  it("aborts cleanly during a short Retry-After sleep when AbortSignal fires", async () => {
    const controller = new AbortController();
    const create = vi.fn(async () => {
      setTimeout(() => controller.abort(new Error("request aborted")), 10);
      throw makeRateLimitError("2");
    });

    await expect(
      createGroqCompletionWithFallback(
        { chat: { completions: { create } } } as unknown as Groq,
        { messages: [{ role: "user", content: "hi" }] },
        controller.signal
      )
    ).rejects.toThrow("request aborted");
    expect(create).toHaveBeenCalledTimes(1);
  });
});

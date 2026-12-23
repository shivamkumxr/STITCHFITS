import Groq from "groq-sdk";

export const FREE_GROQ_FALLBACK_MODELS = [
  "openai/gpt-oss-120b",
  "openai/gpt-oss-20b",
  "qwen/qwen3.8-27b",
] as const;

const MAX_RETRY_AFTER_MS = 2_000;
const rejectedModels = new Set<string>();

export class GroqRateLimitError extends Error {
  readonly status = 429;
  readonly retryAfterSeconds: number;

  constructor(retryAfterSeconds = 60, message?: string) {
    super(
      message ||
        "All free-tier Groq AI models are temporarily rate-limited. Please wait a moment and try again."
    );
    this.name = "GroqRateLimitError";
    this.retryAfterSeconds = Math.max(1, Math.ceil(retryAfterSeconds));
  }
}

export function resetRejectedGroqModelsForTests(): void {
  rejectedModels.clear();
}

export function getCandidateGroqModels(): string[] {
  const configured = (process.env.NEXT_PUBLIC_GROQ_MODEL || FREE_GROQ_FALLBACK_MODELS[0])
    .trim()
    .replace(/^["']|["']$/g, "");
  return Array.from(new Set([configured, ...FREE_GROQ_FALLBACK_MODELS])).filter(
    (m) => !rejectedModels.has(m)
  );
}

export function isGroqModelNotFoundError(err: unknown): boolean {
  const status =
    typeof err === "object" && err !== null && "status" in err
      ? (err as { status?: unknown }).status
      : undefined;
  if (status === 404 || status === 403) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("model_not_found") ||
    msg.includes("does not exist") ||
    msg.includes("do not have access") ||
    msg.includes("decommissioned") ||
    msg.includes("not allowed") ||
    msg.includes("404") ||
    msg.includes("403")
  );
}

export function isGroqRateLimitError(err: unknown): boolean {
  if (typeof err === "object" && err !== null) {
    const rec = err as { status?: unknown; code?: unknown };
    if (rec.status === 429) return true;
    if (typeof rec.code === "string" && rec.code.toLowerCase() === "rate_limit_exceeded") {
      return true;
    }
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("rate_limit_exceeded") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    /\b429\b/.test(msg)
  );
}

export function parseRetryAfterMs(err: unknown): number | null {
  if (typeof err !== "object" || err === null || !("headers" in err)) {
    return null;
  }
  const headers = (err as { headers?: unknown }).headers;
  let raw: string | null = null;
  if (headers && typeof (headers as Headers).get === "function") {
    raw = (headers as Headers).get("retry-after");
  } else if (headers && typeof headers === "object") {
    const record = headers as Record<string, unknown>;
    const key = Object.keys(record).find((k) => k.toLowerCase() === "retry-after");
    if (key && record[key] !== undefined && record[key] !== null) {
      raw = String(Array.isArray(record[key]) ? record[key][0] : record[key]);
    }
  }
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Math.round(Number(trimmed) * 1000));
  }
  const parsedDate = Date.parse(trimmed);
  if (!Number.isNaN(parsedDate)) {
    return Math.max(0, parsedDate - Date.now());
  }
  return null;
}

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new Error("Aborted"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new Error("Aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

type ChatCompletionParams = Omit<
  Parameters<Groq["chat"]["completions"]["create"]>[0],
  "model" | "stream"
>;

type NonStreamingChatCompletion = Extract<
  Awaited<ReturnType<Groq["chat"]["completions"]["create"]>>,
  { choices: unknown[] }
>;

export async function createGroqCompletionWithFallback(
  groq: Groq,
  params: ChatCompletionParams,
  signal?: AbortSignal
): Promise<{
  completion: NonStreamingChatCompletion;
  modelUsed: string;
}> {
  const models = getCandidateGroqModels();
  const candidates = models.length > 0 ? models : [...FREE_GROQ_FALLBACK_MODELS];
  let lastError: unknown;
  let rateLimitedCount = 0;
  let maxRetryAfterSeconds: number | null = null;

  for (const model of candidates) {
    // At most 1 short bounded retry per model when Retry-After <= 2s
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const completion = (await groq.chat.completions.create(
          {
            ...params,
            model,
            stream: false,
          },
          signal ? { signal } : undefined
        )) as NonStreamingChatCompletion;
        return { completion, modelUsed: model };
      } catch (err) {
        lastError = err;

        if (isGroqModelNotFoundError(err)) {
          rejectedModels.add(model);
          break; // Move to next free-tier Groq model
        }

        if (isGroqRateLimitError(err)) {
          const retryAfterMs = parseRetryAfterMs(err);
          if (retryAfterMs !== null) {
            const retryAfterSeconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
            maxRetryAfterSeconds =
              maxRetryAfterSeconds === null
                ? retryAfterSeconds
                : Math.max(maxRetryAfterSeconds, retryAfterSeconds);
          }

          if (
            attempt === 0 &&
            retryAfterMs !== null &&
            retryAfterMs <= MAX_RETRY_AFTER_MS &&
            !signal?.aborted
          ) {
            await sleepAbortable(retryAfterMs, signal);
            continue;
          }

          rateLimitedCount += 1;
          console.warn("[groq] Rate-limited (429) on model, trying next free-tier fallback:", {
            model,
            retryAfterSeconds:
              retryAfterMs !== null ? Math.ceil(retryAfterMs / 1000) : null,
          });
          break; // Never permanently reject a model on transient 429
        }

        throw err;
      }
    }
  }

  if (rateLimitedCount > 0 && rateLimitedCount >= candidates.length) {
    throw new GroqRateLimitError(maxRetryAfterSeconds ?? 60);
  }
  if (rateLimitedCount > 0 && isGroqRateLimitError(lastError)) {
    throw new GroqRateLimitError(maxRetryAfterSeconds ?? 60);
  }

  throw lastError instanceof Error ? lastError : new Error("All Groq candidate models failed");
}

import Groq from "groq-sdk";

const rejectedModels = new Set<string>();

export function getCandidateGroqModels(): string[] {
  const configured = (process.env.NEXT_PUBLIC_GROQ_MODEL || "openai/gpt-oss-120b")
    .trim()
    .replace(/^["']|["']$/g, "");
  return Array.from(
    new Set([configured, "openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"])
  ).filter((m) => !rejectedModels.has(m));
}

export function isGroqModelNotFoundError(err: unknown): boolean {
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
  const candidates =
    models.length > 0 ? models : ["openai/gpt-oss-120b", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"];
  let lastError: unknown;

  for (const model of candidates) {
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
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All Groq candidate models failed");
}

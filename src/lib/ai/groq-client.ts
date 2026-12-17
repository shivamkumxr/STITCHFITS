import Groq from "groq-sdk";

export function getCandidateGroqModels(): string[] {
  const configured = process.env.NEXT_PUBLIC_GROQ_MODEL || "llama-3.3-70b-versatile";
  return Array.from(
    new Set([configured, "openai/gpt-oss-120b", "openai/gpt-oss-20b"])
  );
}

export function isGroqModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("model_not_found") ||
    msg.includes("does not exist") ||
    msg.includes("decommissioned") ||
    msg.includes("404")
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
  let lastError: unknown;

  for (const model of models) {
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
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("All Groq candidate models failed");
}

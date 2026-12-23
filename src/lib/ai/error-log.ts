export interface SafeErrorLogFields {
  name: string;
  status: number | null;
  code: string | null;
  message: string;
}

export function redactPotentialSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[^\s"',}]+/gi, "Bearer [REDACTED]")
    .replace(/\bgsk_[A-Za-z0-9_-]+/g, "gsk_[REDACTED]")
    .replace(/\bhf_[A-Za-z0-9_-]+/g, "hf_[REDACTED]")
    .replace(/\bsbp_[A-Za-z0-9_-]+/g, "sbp_[REDACTED]")
    .replace(/authorization["']?\s*[:=]\s*["']?[^\s"',}]+/gi, "authorization=[REDACTED]")
    .slice(0, 200);
}

export function getSafeErrorLogFields(err: unknown): SafeErrorLogFields {
  if (err instanceof Error) {
    const rec = err as Error & { status?: unknown; code?: unknown };
    return {
      name: err.name || "Error",
      status: typeof rec.status === "number" ? rec.status : null,
      code: typeof rec.code === "string" ? rec.code : null,
      message: redactPotentialSecrets(err.message),
    };
  }
  return {
    name: "UnknownError",
    status: null,
    code: null,
    message: typeof err === "string" ? redactPotentialSecrets(err) : "Non-error thrown",
  };
}

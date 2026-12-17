import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const optionalNonEmptyString = () =>
  z.preprocess(emptyToUndefined, z.string().min(1).optional());

const optionalUrlString = () =>
  z.preprocess(emptyToUndefined, z.string().url().optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_SITE_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("http://localhost:3000")
  ),
  NEXT_PUBLIC_SUPABASE_URL: optionalUrlString(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalNonEmptyString(),
  SUPABASE_SERVICE_ROLE_KEY: optionalNonEmptyString(),
  NEXT_PUBLIC_GROQ_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().min(1).default("llama-3.3-70b-versatile")
  ),
  GROQ_API_KEY: optionalNonEmptyString(),
  NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME: optionalNonEmptyString(),
  CLOUDINARY_API_KEY: optionalNonEmptyString(),
  CLOUDINARY_API_SECRET: optionalNonEmptyString(),
  CLOUDINARY_UPLOAD_PRESET: optionalNonEmptyString(),
  RAZORPAY_KEY_ID: optionalNonEmptyString(),
  RAZORPAY_KEY_SECRET: optionalNonEmptyString(),
  RAZORPAY_WEBHOOK_SECRET: optionalNonEmptyString(),
  UPSTASH_REDIS_REST_URL: optionalUrlString(),
  UPSTASH_REDIS_REST_TOKEN: optionalNonEmptyString(),
  VTON_PROVIDER: optionalNonEmptyString(),
  VTON_API_URL: optionalUrlString(),
  VTON_API_KEY: optionalNonEmptyString(),
  HF_TOKEN: optionalNonEmptyString(),
});

export type ValidatedEnv = z.infer<typeof envSchema>;

const PLACEHOLDER_TOKENS = ["placeholder", "gsk_placeholder", "rzp_test_placeholder"];

function isPlaceholder(value?: string): boolean {
  if (!value) return true;
  const lower = value.toLowerCase();
  return PLACEHOLDER_TOKENS.some((token) => lower.includes(token));
}

export function isLiveProductionRuntime(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  );
}

export function getEnv(): ValidatedEnv {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const invalidFields = Object.keys(result.error.flatten().fieldErrors);
    console.error("Invalid environment variables for keys:", invalidFields.join(", "));
    throw new Error(
      `Invalid environment configuration (${invalidFields.join(", ")}). Check your .env file.`
    );
  }

  const env = result.data;

  // Enforce required secrets in live production runtime without leaking values
  if (isLiveProductionRuntime()) {
    const missingOrPlaceholder: string[] = [];

    if (!env.NEXT_PUBLIC_SUPABASE_URL || isPlaceholder(env.NEXT_PUBLIC_SUPABASE_URL)) {
      missingOrPlaceholder.push("NEXT_PUBLIC_SUPABASE_URL");
    }
    if (!env.NEXT_PUBLIC_SUPABASE_ANON_KEY || isPlaceholder(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) {
      missingOrPlaceholder.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    }
    if (!env.SUPABASE_SERVICE_ROLE_KEY || isPlaceholder(env.SUPABASE_SERVICE_ROLE_KEY)) {
      missingOrPlaceholder.push("SUPABASE_SERVICE_ROLE_KEY");
    }
    if (!env.GROQ_API_KEY || isPlaceholder(env.GROQ_API_KEY)) {
      missingOrPlaceholder.push("GROQ_API_KEY");
    }
    if (!env.UPSTASH_REDIS_REST_URL || isPlaceholder(env.UPSTASH_REDIS_REST_URL)) {
      missingOrPlaceholder.push("UPSTASH_REDIS_REST_URL");
    }
    if (!env.UPSTASH_REDIS_REST_TOKEN || isPlaceholder(env.UPSTASH_REDIS_REST_TOKEN)) {
      missingOrPlaceholder.push("UPSTASH_REDIS_REST_TOKEN");
    }

    if (missingOrPlaceholder.length > 0) {
      throw new Error(
        `Missing or placeholder production environment variables: ${missingOrPlaceholder.join(", ")}`
      );
    }
  } else if (env.NODE_ENV === "development") {
    if (!env.UPSTASH_REDIS_REST_URL || !env.UPSTASH_REDIS_REST_TOKEN) {
      console.warn(
        "[env] UPSTASH_REDIS_REST_URL/TOKEN not set; rate limiting runs in development bypass mode."
      );
    }
  }

  return env;
}

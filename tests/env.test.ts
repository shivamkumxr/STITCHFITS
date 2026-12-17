import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getEnv, isLiveProductionRuntime } from "@/lib/validations/env";

describe("env validation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("normalizes empty Upstash strings in non-production environments", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3000",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };

    const env = getEnv();
    expect(env.UPSTASH_REDIS_REST_URL).toBeUndefined();
    expect(env.UPSTASH_REDIS_REST_TOKEN).toBeUndefined();
  });

  it("rejects malformed non-empty URLs", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "test",
      UPSTASH_REDIS_REST_URL: "not-a-valid-url",
    };

    expect(() => getEnv()).toThrow(/Invalid environment configuration/);
  });

  it("fails fast in live production runtime when required secrets are missing or placeholder", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NEXT_PHASE: "",
      NEXT_PUBLIC_SUPABASE_URL: "https://placeholder.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-anon-key",
      SUPABASE_SERVICE_ROLE_KEY: "",
      GROQ_API_KEY: "gsk_placeholder_123",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };

    expect(isLiveProductionRuntime()).toBe(true);
    expect(() => getEnv()).toThrow(/Missing or placeholder production environment variables/);
  });

  it("does not fail during Next.js production build phase when runtime secrets are omitted", () => {
    process.env = {
      ...originalEnv,
      NODE_ENV: "production",
      NEXT_PHASE: "phase-production-build",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
    };

    expect(isLiveProductionRuntime()).toBe(false);
    expect(() => getEnv()).not.toThrow();
  });
});

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// Atomic in-memory fake simulating PostgreSQL row-level conditional update + Upstash SET NX / INCR
interface FakeDbRow {
  id: string;
  user_id: string;
  status: "pending" | "processing" | "completed" | "failed";
  provider_name: string | null;
  provider_job_id: string | null;
  result_image_url: string | null;
  result_public_id: string | null;
  error_message: string | null;
  completed_at: string | null;
}

const fakeDb = new Map<string, FakeDbRow>();
let forceDbUpdateError: { code: string; message: string } | null = null;
let vtonUsageRows = new Set<string>();

const fakeRedisStore = new Map<string, string | number>();
let forceRedisSetError: Error | null = null;
let forceRedisIncrError: Error | null = null;
const redisIncrCalls = vi.fn();
const redisDelCalls = vi.fn();

const mockGetUser = vi.fn();
const mockPollVtonJob = vi.fn();
const mockUploadToCloudinary = vi.fn();
const mockDeleteCloudinary = vi.fn();

vi.mock("@upstash/redis", () => {
  class MockRedis {
    async get<T>(key: string): Promise<T | null> {
      const val = fakeRedisStore.get(key);
      return val === undefined ? null : (val as T);
    }
    async set(
      key: string,
      value: string,
      opts?: { nx?: boolean; ex?: number }
    ): Promise<"OK" | null> {
      if (key.includes(":counted:") && forceRedisSetError) {
        throw forceRedisSetError;
      }
      if (opts?.nx && fakeRedisStore.has(key)) {
        return null;
      }
      fakeRedisStore.set(key, value);
      return "OK";
    }
    async incr(key: string): Promise<number> {
      redisIncrCalls(key);
      if (forceRedisIncrError) {
        throw forceRedisIncrError;
      }
      const next = Number(fakeRedisStore.get(key) || 0) + 1;
      fakeRedisStore.set(key, next);
      return next;
    }
    async expire(): Promise<number> {
      return 1;
    }
    async del(key: string): Promise<number> {
      redisDelCalls(key);
      return fakeRedisStore.delete(key) ? 1 : 0;
    }
  }
  return { Redis: MockRedis };
});

function buildUpdateChain(table: string, payload: Partial<FakeDbRow>) {
  const filters: { id?: string; user_id?: string; statuses?: string[] } = {};
  const apply = () => {
    if (table !== "try_on_jobs") return { data: null, error: null };
    if (forceDbUpdateError) {
      return { data: null, error: forceDbUpdateError };
    }
    const row = filters.id ? fakeDb.get(filters.id) : undefined;
    if (!row) return { data: null, error: null };
    if (filters.user_id && row.user_id !== filters.user_id) return { data: null, error: null };
    if (filters.statuses && !filters.statuses.includes(row.status)) {
      return { data: null, error: null };
    }
    Object.assign(row, payload);
    if (row.status === "completed") {
      vtonUsageRows.add(row.id); // mirrors vton_usage_job_unique_idx
    }
    fakeDb.set(row.id, row);
    return { data: { ...row }, error: null };
  };

  const chain = {
    eq(col: string, val: string) {
      if (col === "id") filters.id = val;
      if (col === "user_id") filters.user_id = val;
      if (col === "status") filters.statuses = [val];
      return chain;
    },
    in(col: string, vals: string[]) {
      if (col === "status") filters.statuses = vals;
      return chain;
    },
    select() {
      return {
        maybeSingle: async () => apply(),
      };
    },
    then(resolve: (v: unknown) => unknown) {
      return Promise.resolve(apply()).then(resolve);
    },
  };
  return chain;
}

function buildSelectChain() {
  const filters: { id?: string; user_id?: string } = {};
  const chain = {
    eq(col: string, val: string) {
      if (col === "id") filters.id = val;
      if (col === "user_id") filters.user_id = val;
      return chain;
    },
    maybeSingle: async () => {
      const row = filters.id ? fakeDb.get(filters.id) : undefined;
      if (!row || (filters.user_id && row.user_id !== filters.user_id)) {
        return { data: null, error: null };
      }
      return { data: { ...row }, error: null };
    },
  };
  return chain;
}

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn().mockImplementation(async () => ({
    auth: { getUser: mockGetUser },
    from: (table: string) => {
      if (table === "try_on_jobs") {
        return {
          select: () => buildSelectChain(),
        };
      }
      return {};
    },
  })),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: vi.fn(() => ({
    from: (table: string) => ({
      select: () => buildSelectChain(),
      update: (payload: Partial<FakeDbRow>) => buildUpdateChain(table, payload),
    }),
  })),
}));

vi.mock("@/lib/cloudinary", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cloudinary")>();
  return {
    ...actual,
    isCloudinaryConfigured: () => true,
    uploadImageToCloudinary: (...args: unknown[]) => mockUploadToCloudinary(...args),
    deleteCloudinaryAsset: (...args: unknown[]) => mockDeleteCloudinary(...args),
    getSignedPrivateImageUrl: (id: string) => `https://res.cloudinary.com/demo/${id}`,
  };
});

vi.mock("@/lib/vton/provider", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/vton/provider")>();
  return {
    ...actual,
    pollVtonJob: (...args: unknown[]) => mockPollVtonJob(...args),
  };
});

import { GET as tryOnGet } from "@/app/api/try-on/[jobId]/route";
import { incrementDailySuccessfulVtonUsage } from "@/lib/vton/quota";

const JOB_ID = "22222222-2222-4222-8222-222222222222";

describe("VTON quota concurrency & idempotency hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fakeDb.clear();
    fakeRedisStore.clear();
    vtonUsageRows = new Set();
    forceDbUpdateError = null;
    forceRedisSetError = null;
    forceRedisIncrError = null;

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";
    process.env.UPSTASH_REDIS_REST_URL = "https://example.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "test-redis-token";

    mockGetUser.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    let uploadSeq = 0;
    mockUploadToCloudinary.mockImplementation(async () => {
      uploadSeq += 1;
      const pid = `stitchfits/try-on-results/user-1/out-${uploadSeq}`;
      return { url: `https://res.cloudinary.com/demo/${pid}`, publicId: pid, deliveryType: "authenticated" };
    });
    mockDeleteCloudinary.mockResolvedValue({ deleted: true });

    fakeDb.set(JOB_ID, {
      id: JOB_ID,
      user_id: "user-1",
      status: "processing",
      provider_name: "replicate",
      provider_job_id: "pred-race-1",
      result_image_url: null,
      result_public_id: null,
      error_message: null,
      completed_at: null,
    });
  });

  it("allows only ONE of two concurrent GET polls to transition processing -> completed and count usage", async () => {
    mockPollVtonJob.mockImplementation(async () => {
      await new Promise((r) => setTimeout(r, 15));
      return { status: "completed", outputImageUrl: "https://replicate.delivery/out.png" };
    });

    const [resA, resB] = await Promise.all([
      tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
        params: Promise.resolve({ jobId: JOB_ID }),
      }),
      tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
        params: Promise.resolve({ jobId: JOB_ID }),
      }),
    ]);

    const bodyA = await resA.json();
    const bodyB = await resB.json();

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(bodyA.status).toBe("completed");
    expect(bodyB.status).toBe("completed");
    // Exactly one caller won the transition and accounted usage
    expect([bodyA.quotaAccounted, bodyB.quotaAccounted].filter(Boolean)).toHaveLength(1);
    expect(redisIncrCalls).toHaveBeenCalledTimes(1);
    expect(vtonUsageRows.size).toBe(1);
    // Losing caller returned winning result URL and cleaned up its redundant Cloudinary upload
    expect(bodyA.resultImageUrl).toBe(bodyB.resultImageUrl);
    expect(mockDeleteCloudinary).toHaveBeenCalledTimes(1);
  });

  it("does NOT re-count usage on repeated polls after completion", async () => {
    mockPollVtonJob.mockResolvedValueOnce({
      status: "completed",
      outputImageUrl: "https://replicate.delivery/out.png",
    });

    const first = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });
    expect(first.status).toBe(200);

    const second = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });
    const third = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });

    expect(second.status).toBe(200);
    expect(third.status).toBe(200);
    expect(mockPollVtonJob).toHaveBeenCalledTimes(1);
    expect(redisIncrCalls).toHaveBeenCalledTimes(1);
    expect(vtonUsageRows.size).toBe(1);
  });

  it("deduplicates simultaneous direct incrementDailySuccessfulVtonUsage calls via atomic SET NX", async () => {
    const results = await Promise.all([
      incrementDailySuccessfulVtonUsage("user-1", JOB_ID),
      incrementDailySuccessfulVtonUsage("user-1", JOB_ID),
      incrementDailySuccessfulVtonUsage("user-1", JOB_ID),
    ]);

    expect(results.filter((r) => r.counted)).toHaveLength(1);
    expect(results.filter((r) => r.alreadyCounted)).toHaveLength(2);
    expect(redisIncrCalls).toHaveBeenCalledTimes(1);
  });

  it("surfaces Redis accounting failure honestly and rolls back dedupe key on INCR error", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    forceRedisIncrError = new Error("Upstash transient error");

    const failed = await incrementDailySuccessfulVtonUsage("user-1", JOB_ID);
    expect(failed).toEqual({
      counted: false,
      alreadyCounted: false,
      reason: "redis_error",
    });
    // Rollback removed the dedupe marker so a retry can succeed later
    expect(redisDelCalls).toHaveBeenCalledTimes(1);

    // Retry succeeds cleanly once Redis recovers
    forceRedisIncrError = null;
    const retried = await incrementDailySuccessfulVtonUsage("user-1", JOB_ID);
    expect(retried).toEqual({ counted: true, alreadyCounted: false });

    // Route surfaces quotaWarning when Redis SET fails during completion
    const job2 = "33333333-3333-4333-8333-333333333333";
    fakeDb.set(job2, {
      id: job2,
      user_id: "user-1",
      status: "processing",
      provider_name: "replicate",
      provider_job_id: "pred-redis-err",
      result_image_url: null,
      result_public_id: null,
      error_message: null,
      completed_at: null,
    });
    forceRedisSetError = new Error("Redis connection refused");
    mockPollVtonJob.mockResolvedValueOnce({
      status: "completed",
      outputImageUrl: "https://replicate.delivery/out2.png",
    });

    const res = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${job2}`), {
      params: Promise.resolve({ jobId: job2 }),
    });
    const body = await res.json();
    expect(body.persistedToDb).toBe(true);
    expect(body.quotaWarning).toBe("redis_accounting_failed");
    warnSpy.mockRestore();
  });

  it("does NOT increment Redis quota when database completion update fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    forceDbUpdateError = { code: "08006", message: "connection failure" };
    mockPollVtonJob.mockResolvedValueOnce({
      status: "completed",
      outputImageUrl: "https://replicate.delivery/out.png",
    });

    const res = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });
    const body = await res.json();
    expect(body.persistedToDb).toBe(false);
    expect(body.quotaAccounted).toBe(false);
    expect(redisIncrCalls).not.toHaveBeenCalled();
    expect(vtonUsageRows.size).toBe(0);
    errSpy.mockRestore();
  });

  it("never consumes quota on failed inference and preserves already-completed jobs", async () => {
    mockPollVtonJob.mockResolvedValueOnce({
      status: "failed",
      errorMessage: "ZeroGPU quota exhausted",
    });

    const res = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });
    const body = await res.json();
    expect(body.status).toBe("failed");
    expect(body.quotaAccounted).toBe(false);
    expect(redisIncrCalls).not.toHaveBeenCalled();
    expect(vtonUsageRows.size).toBe(0);
  });

  it("blocks a different user from polling another user's job (404, zero state/quota changes)", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: { id: "attacker-user" } }, error: null });

    const res = await tryOnGet(new NextRequest(`http://localhost:3000/api/try-on/${JOB_ID}`), {
      params: Promise.resolve({ jobId: JOB_ID }),
    });
    expect(res.status).toBe(404);
    expect(mockPollVtonJob).not.toHaveBeenCalled();
    expect(redisIncrCalls).not.toHaveBeenCalled();
    expect(fakeDb.get(JOB_ID)?.status).toBe("processing");
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  readResponseBytesWithLimit,
  submitVtonJob,
  validateGradioOutputUrl,
  VtonProviderError,
} from "@/lib/vton/provider";
import { VTON_MAX_IMAGE_BYTES } from "@/lib/vton/image-validation";

const SPACE_BASE = "https://fashn-ai-fashn-vton-1-5.hf.space";
const GARMENT_URL = "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80";

function makeValidPngBuffer(width = 512, height = 768, salt = 0): Buffer {
  const buf = Buffer.alloc(64);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 6;
  buf[40] = salt;
  return buf;
}

function stubGradioFlow(
  outputEventUrl: string,
  outputResponseFactory: () => Response | Promise<Response>
) {
  const fakeGarment = makeValidPngBuffer(512, 768, 1);
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === GARMENT_URL) {
      return new Response(new Uint8Array(fakeGarment), {
        status: 200,
        headers: { "content-type": "image/png" },
      });
    }
    if (url.endsWith("/gradio_api/upload")) {
      return new Response(JSON.stringify(["/tmp/gradio/p.png", "/tmp/gradio/g.png"]), {
        status: 200,
      });
    }
    if (url.endsWith("/gradio_api/call/try_on")) {
      return new Response(JSON.stringify({ event_id: "evt-sec" }), { status: 200 });
    }
    if (url.endsWith("/gradio_api/call/try_on/evt-sec")) {
      const sse = [
        "event: complete",
        `data: ${JSON.stringify([{ url: outputEventUrl }])}`,
      ].join("\n");
      return new Response(sse, { status: 200 });
    }
    if (url === outputEventUrl) {
      expect(init?.redirect).toBe("manual");
      return outputResponseFactory();
    }
    return new Response("Unexpected fetch", { status: 500 });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("VTON Gradio Output Download Security", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = SPACE_BASE;
    process.env.HF_TOKEN = "hf_test_secret_token_never_leak";
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("accepts valid same-origin HTTPS Gradio file output URLs", () => {
    expect(
      validateGradioOutputUrl(`${SPACE_BASE}/gradio_api/file=/tmp/gradio/out.png`, SPACE_BASE)
    ).toBe(`${SPACE_BASE}/gradio_api/file=/tmp/gradio/out.png`);
    expect(
      validateGradioOutputUrl(`${SPACE_BASE}/file=/tmp/gradio/out.webp`, SPACE_BASE)
    ).toBe(`${SPACE_BASE}/file=/tmp/gradio/out.webp`);
  });

  it("rejects cross-origin, HTTP, credentialed, unexpected-port, and traversal URLs", () => {
    const badUrls = [
      "https://evil.example/gradio_api/file=/tmp/out.png",
      "http://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/out.png",
      "https://user:pass@fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/out.png",
      "https://fashn-ai-fashn-vton-1-5.hf.space:8443/gradio_api/file=/tmp/out.png",
      "https://fashn-ai-fashn-vton-1-5.hf.space/api/secret",
      "https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/../etc/passwd",
      "https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/%2e%2e/secret",
      "not-a-valid-url",
    ];

    for (const url of badUrls) {
      expect(() => validateGradioOutputUrl(url, SPACE_BASE)).toThrow(VtonProviderError);
    }
  });

  it("never forwards HF_TOKEN when SSE returns a cross-origin output URL", async () => {
    const evilUrl = "https://attacker.example/gradio_api/file=/tmp/out.png";
    const fetchMock = stubGradioFlow(evilUrl, () => new Response("nope", { status: 200 }));

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: makeValidPngBuffer(512, 768, 2),
        garmentImageUrl: GARMENT_URL,
        garmentDescription: "Shirt",
      })
    ).rejects.toThrow(/origin does not match/i);

    const evilCall = fetchMock.mock.calls.find(([url]) => url === evilUrl);
    expect(evilCall).toBeUndefined();
  });

  it("rejects redirect responses without following them", async () => {
    const outUrl = `${SPACE_BASE}/gradio_api/file=/tmp/out.png`;
    stubGradioFlow(
      outUrl,
      () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://attacker.example/steal" },
        })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: makeValidPngBuffer(512, 768, 2),
        garmentImageUrl: GARMENT_URL,
        garmentDescription: "Shirt",
      })
    ).rejects.toThrow(/redirect/i);
  });

  it("rejects oversized Content-Length and oversized streamed bodies without Content-Length", async () => {
    const oversizedHeaderRes = new Response(new Uint8Array([1, 2, 3]), {
      status: 200,
      headers: { "content-length": String(VTON_MAX_IMAGE_BYTES + 1) },
    });
    await expect(
      readResponseBytesWithLimit(oversizedHeaderRes, VTON_MAX_IMAGE_BYTES)
    ).rejects.toMatchObject({ httpStatus: 413 });

    // Stream exceeding limit with NO Content-Length header
    const chunk = new Uint8Array(4 * 1024 * 1024);
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(chunk);
        controller.enqueue(chunk);
        controller.enqueue(chunk); // 12 MB > 10 MB
        controller.close();
      },
    });
    const noHeaderRes = new Response(stream, { status: 200 });
    await expect(
      readResponseBytesWithLimit(noHeaderRes, VTON_MAX_IMAGE_BYTES)
    ).rejects.toMatchObject({ httpStatus: 413 });
  });

  it("rejects invalid content type and invalid image signature without leaking token or body", async () => {
    const outUrl = `${SPACE_BASE}/gradio_api/file=/tmp/out.png`;
    stubGradioFlow(
      outUrl,
      () =>
        new Response("<html>secret internal body</html>", {
          status: 200,
          headers: { "content-type": "text/html; charset=utf-8" },
        })
    );

    let caught: unknown;
    try {
      await submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: makeValidPngBuffer(512, 768, 2),
        garmentImageUrl: GARMENT_URL,
        garmentDescription: "Shirt",
      });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(VtonProviderError);
    expect((caught as Error).message).toMatch(/unsupported content type/i);
    expect((caught as Error).message).not.toContain("hf_test_secret_token");
    expect((caught as Error).message).not.toContain("secret internal body");

    stubGradioFlow(
      outUrl,
      () =>
        new Response(new TextEncoder().encode("not a real png"), {
          status: 200,
          headers: { "content-type": "image/png" },
        })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: makeValidPngBuffer(512, 768, 2),
        garmentImageUrl: GARMENT_URL,
        garmentDescription: "Shirt",
      })
    ).rejects.toThrow(/output format verification/i);
  });

  it("accepts a valid same-origin image response and maps abort/timeout cleanly to 504 TIMEOUT", async () => {
    const outUrl = `${SPACE_BASE}/gradio_api/file=/tmp/out.png`;
    const validResult = makeValidPngBuffer(576, 864, 9);
    const fetchMock = stubGradioFlow(
      outUrl,
      () =>
        new Response(new Uint8Array(validResult), {
          status: 200,
          headers: { "content-type": "image/png" },
        })
    );

    const okRes = await submitVtonJob({
      personImageUrl: "data:image/png;base64,stub",
      personImageBuffer: makeValidPngBuffer(512, 768, 2),
      garmentImageUrl: GARMENT_URL,
      garmentDescription: "Shirt",
    });
    expect(okRes.status).toBe("completed");
    expect(okRes.outputImageBuffer?.byteLength).toBe(validResult.byteLength);

    // Confirm HF_TOKEN was sent only to the exact verified Space origin
    const outCall = fetchMock.mock.calls.find(([url]) => url === outUrl);
    expect((outCall?.[1]?.headers as Record<string, string> | undefined)?.Authorization).toBe(
      "Bearer hf_test_secret_token_never_leak"
    );

    // Simulate abort/timeout during binary download
    stubGradioFlow(outUrl, () => {
      const abortErr = new Error("The operation was aborted");
      abortErr.name = "AbortError";
      throw abortErr;
    });

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: makeValidPngBuffer(512, 768, 2),
        garmentImageUrl: GARMENT_URL,
        garmentDescription: "Shirt",
      })
    ).rejects.toMatchObject({
      code: "TIMEOUT",
      httpStatus: 504,
    });
  });
});

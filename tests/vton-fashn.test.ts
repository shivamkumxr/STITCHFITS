import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getVtonProviderConfig,
  mapCategoryForFashn,
  submitVtonJob,
  VtonProviderError,
} from "@/lib/vton/provider";
import {
  detectImageMimeFromBuffer,
  validateImageBuffer,
} from "@/lib/vton/image-validation";
import {
  detectGarmentPhotoType,
  supportsVirtualTryOnCategory,
} from "@/lib/vton/capabilities";

function makeValidPngBuffer(width = 512, height = 768): Buffer {
  // Valid minimal PNG header + IHDR chunk (enough for magic-byte + dimension validation)
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 2;
  return buf;
}

describe("FASHN VTON v1.5 provider & validation", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    process.env = originalEnv;
  });

  it("treats fashn-hf as configured with VTON_API_URL alone (no paid key required)", () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";
    delete process.env.VTON_API_KEY;
    delete process.env.HF_TOKEN;

    const cfg = getVtonProviderConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.provider).toBe("fashn-hf");
  });

  it("maps STITCHFITS apparel categories including Indian wear to documented FASHN VTON v1.5 categories", () => {
    expect(mapCategoryForFashn("Shirts")).toBe("tops");
    expect(mapCategoryForFashn("Outerwear")).toBe("tops");
    expect(mapCategoryForFashn("Trousers")).toBe("bottoms");
    expect(mapCategoryForFashn("Palazzo")).toBe("bottoms");
    expect(mapCategoryForFashn("Skirts")).toBe("bottoms");
    expect(mapCategoryForFashn("Dresses")).toBe("one-pieces");
    expect(mapCategoryForFashn("Anarkali")).toBe("one-pieces");
    expect(mapCategoryForFashn("Saree")).toBe("one-pieces");
    expect(mapCategoryForFashn("Shirts", "one-pieces")).toBe("one-pieces");
  });

  it("detects flat-lay vs model-worn garments and excludes non-garment accessories", () => {
    expect(detectGarmentPhotoType("/images/look-item-blazer.jpg")).toBe("flat-lay");
    expect(detectGarmentPhotoType("/images/look-item-corset.jpg")).toBe("flat-lay");
    expect(detectGarmentPhotoType("/images/look-item-halter.jpg")).toBe("flat-lay");
    expect(detectGarmentPhotoType("/images/look-item-trousers.jpg")).toBe("model");
    expect(detectGarmentPhotoType("/images/shop-the-look.jpg")).toBe("model");
    expect(detectGarmentPhotoType("https://cdn.example.com/shirt.jpg", ["flat-lay"])).toBe("flat-lay");

    expect(supportsVirtualTryOnCategory("Shirts")).toBe(true);
    expect(supportsVirtualTryOnCategory("Trousers")).toBe(true);
    expect(supportsVirtualTryOnCategory("Belts")).toBe(false);
    expect(supportsVirtualTryOnCategory("Watches")).toBe(false);
    expect(supportsVirtualTryOnCategory("Scarves")).toBe(false);
    expect(supportsVirtualTryOnCategory("Clutches")).toBe(false);
    expect(supportsVirtualTryOnCategory("Handbags")).toBe(false);
    expect(supportsVirtualTryOnCategory("Sunglasses")).toBe(false);
  });

  it("rejects echoed output when SHA-256 matches input person image bytes", async () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";

    const sameBuffer = makeValidPngBuffer(512, 768);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.startsWith("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80")) {
          return new Response(new Uint8Array(makeValidPngBuffer(512, 768)), { status: 200 });
        }
        if (url.endsWith("/gradio_api/upload")) {
          return new Response(
            JSON.stringify(["/tmp/gradio/person.png", "/tmp/gradio/garment.png"]),
            { status: 200 }
          );
        }
        if (url.endsWith("/gradio_api/call/try_on")) {
          return new Response(JSON.stringify({ event_id: "evt-echo" }), { status: 200 });
        }
        if (url.endsWith("/gradio_api/call/try_on/evt-echo")) {
          return new Response(
            `event: complete\ndata: ${JSON.stringify([{ url: "https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/gradio/echo.png" }])}\n\n`,
            { status: 200 }
          );
        }
        if (url.includes("/gradio_api/file=")) {
          return new Response(new Uint8Array(sameBuffer), { status: 200 });
        }
        return new Response("Not found", { status: 404 });
      })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: sameBuffer,
        garmentImageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
        garmentDescription: "Linen Shirt",
      })
    ).rejects.toMatchObject({
      code: "INFERENCE_FAILED",
      httpStatus: 502,
    });
  });

  it("validates image magic bytes and rejects undersized or spoofed uploads", () => {
    const svgSpoof = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    expect(detectImageMimeFromBuffer(svgSpoof)).toBeNull();
    expect(validateImageBuffer(svgSpoof).ok).toBe(false);

    const tooSmallPng = makeValidPngBuffer(64, 64);
    const smallRes = validateImageBuffer(tooSmallPng, { requireDimensions: true });
    expect(smallRes.ok).toBe(false);

    const validPng = makeValidPngBuffer(512, 768);
    const okRes = validateImageBuffer(validPng, { requireDimensions: true });
    expect(okRes.ok).toBe(true);
    if (okRes.ok) {
      expect(okRes.info.width).toBe(512);
      expect(okRes.info.height).toBe(768);
    }
  });

  it("executes documented Gradio upload -> /call/try_on -> SSE -> binary fetch flow", async () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";

    const fakePerson = makeValidPngBuffer(512, 768);
    const fakeGarment = makeValidPngBuffer(512, 768);
    const fakeResult = makeValidPngBuffer(576, 864);

    const mockFetch = vi.fn(async (url: string) => {
      if (url.startsWith("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80")) {
        return new Response(new Uint8Array(fakeGarment), { status: 200 });
      }
      if (url.endsWith("/gradio_api/upload")) {
        return new Response(
          JSON.stringify(["/tmp/gradio/person.png", "/tmp/gradio/garment.png"]),
          { status: 200 }
        );
      }
      if (url.endsWith("/gradio_api/call/try_on")) {
        return new Response(JSON.stringify({ event_id: "evt-123" }), { status: 200 });
      }
      if (url.endsWith("/gradio_api/call/try_on/evt-123")) {
        const sse = [
          "event: heartbeat",
          "data: null",
          "",
          "event: complete",
          `data: ${JSON.stringify([{ url: "https://fashn-ai-fashn-vton-1-5.hf.space/gradio_api/file=/tmp/gradio/out.webp" }])}`,
        ].join("\n");
        return new Response(sse, { status: 200 });
      }
      if (url.includes("/gradio_api/file=")) {
        return new Response(new Uint8Array(fakeResult), { status: 200 });
      }
      return new Response("Not found", { status: 404 });
    });

    vi.stubGlobal("fetch", mockFetch);

    const res = await submitVtonJob({
      personImageUrl: "data:image/png;base64,stub",
      personImageBuffer: fakePerson,
      garmentImageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
      garmentDescription: "Linen Shirt",
      category: "Shirts",
      fashnCategory: "tops",
      garmentPhotoType: "model",
      numTimesteps: 30,
      guidanceScale: 1.5,
      segmentationFree: true,
    });

    expect(res.status).toBe("completed");
    expect(res.providerName).toBe("fashn-hf");
    expect(res.providerJobId).toBe("evt-123");
    expect(res.outputImageBuffer).toBeInstanceOf(Buffer);
    expect(res.outputImageBuffer?.byteLength).toBe(fakeResult.byteLength);
  });

  it("classifies ZeroGPU quota exhaustion as 429 QUOTA_EXHAUSTED without fake results", async () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";

    const fakePerson = makeValidPngBuffer(512, 768);
    const fakeGarment = makeValidPngBuffer(512, 768);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.startsWith("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80")) {
          return new Response(new Uint8Array(fakeGarment), { status: 200 });
        }
        if (url.endsWith("/gradio_api/upload")) {
          return new Response(
            JSON.stringify(["/tmp/gradio/person.png", "/tmp/gradio/garment.png"]),
            { status: 200 }
          );
        }
        if (url.endsWith("/gradio_api/call/try_on")) {
          return new Response(JSON.stringify({ event_id: "evt-quota" }), { status: 200 });
        }
        if (url.endsWith("/gradio_api/call/try_on/evt-quota")) {
          return new Response(
            'event: error\ndata: "You have exceeded your GPU quota"\n',
            { status: 200 }
          );
        }
        return new Response("error", { status: 500 });
      })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: fakePerson,
        garmentImageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
        garmentDescription: "Linen Shirt",
      })
    ).rejects.toMatchObject({
      name: "VtonProviderError",
      code: "QUOTA_EXHAUSTED",
      httpStatus: 429,
    } satisfies Partial<VtonProviderError>);
  });

  it("classifies sleeping or 503 Hugging Face Space as SPACE_UNAVAILABLE", async () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";

    const fakePerson = makeValidPngBuffer(512, 768);
    const fakeGarment = makeValidPngBuffer(512, 768);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.startsWith("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80")) {
          return new Response(new Uint8Array(fakeGarment), { status: 200 });
        }
        return new Response("Space is building", { status: 503 });
      })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: fakePerson,
        garmentImageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
        garmentDescription: "Linen Shirt",
      })
    ).rejects.toMatchObject({
      code: "SPACE_UNAVAILABLE",
      httpStatus: 503,
    });
  });

  it("maps SSE event: error with null payload to 429 QUOTA_EXHAUSTED", async () => {
    process.env.VTON_PROVIDER = "fashn-hf";
    process.env.VTON_API_URL = "https://fashn-ai-fashn-vton-1-5.hf.space";

    const fakePerson = makeValidPngBuffer(512, 768);
    const fakeGarment = makeValidPngBuffer(512, 768);

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.startsWith("https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80")) {
          return new Response(new Uint8Array(fakeGarment), { status: 200 });
        }
        if (url.endsWith("/gradio_api/upload")) {
          return new Response(
            JSON.stringify(["/tmp/gradio/person.png", "/tmp/gradio/garment.png"]),
            { status: 200 }
          );
        }
        if (url.endsWith("/gradio_api/call/try_on")) {
          return new Response(JSON.stringify({ event_id: "evt-null-quota" }), { status: 200 });
        }
        if (url.endsWith("/gradio_api/call/try_on/evt-null-quota")) {
          return new Response("event: error\ndata: null\n\n", { status: 200 });
        }
        return new Response("error", { status: 500 });
      })
    );

    await expect(
      submitVtonJob({
        personImageUrl: "data:image/png;base64,stub",
        personImageBuffer: fakePerson,
        garmentImageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
        garmentDescription: "Linen Shirt",
      })
    ).rejects.toMatchObject({
      name: "VtonProviderError",
      code: "QUOTA_EXHAUSTED",
      httpStatus: 429,
    } satisfies Partial<VtonProviderError>);
  });
});

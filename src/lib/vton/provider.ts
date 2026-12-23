import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { validateImageBuffer, VTON_MAX_IMAGE_BYTES } from "@/lib/vton/image-validation";
import { isBlockedPrivateHost, validateTrustedVtonFetchUrl } from "@/lib/vton/url-security";
import { cleanEnv } from "@/lib/utils";

export type VtonProviderType = "fashn-hf" | "replicate" | "fal" | "custom";
export type FashnCategory = "tops" | "bottoms" | "one-pieces";
export type FashnGarmentPhotoType = "model" | "flat-lay";

export type VtonErrorCode =
  | "NOT_CONFIGURED"
  | "QUOTA_EXHAUSTED"
  | "QUEUE_FULL"
  | "SPACE_UNAVAILABLE"
  | "TIMEOUT"
  | "INVALID_INPUT"
  | "AUTH_FAILED"
  | "INFERENCE_FAILED";

export class VtonProviderError extends Error {
  readonly code: VtonErrorCode;
  readonly httpStatus: number;

  constructor(message: string, code: VtonErrorCode, httpStatus = 502) {
    super(message);
    this.name = "VtonProviderError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface VtonSubmissionInput {
  personImageUrl: string;
  personImageBuffer?: Buffer;
  personMimeType?: string;
  garmentImageUrl: string;
  garmentDescription: string;
  category?: string;
  fashnCategory?: "auto" | FashnCategory;
  garmentPhotoType?: FashnGarmentPhotoType;
  numTimesteps?: number;
  guidanceScale?: number;
  segmentationFree?: boolean;
  seed?: number;
}

export interface VtonSubmissionResult {
  providerName: VtonProviderType;
  providerJobId: string;
  status: "pending" | "processing" | "completed" | "failed";
  outputImageUrl?: string;
  outputImageBuffer?: Buffer;
  outputMimeType?: string;
  errorMessage?: string;
}

export interface VtonPollResult {
  status: "pending" | "processing" | "completed" | "failed";
  outputImageUrl?: string;
  outputImageBuffer?: Buffer;
  outputMimeType?: string;
  errorMessage?: string;
}

export function getVtonProviderConfig(): {
  configured: boolean;
  provider: VtonProviderType;
  apiUrl: string;
  apiKey: string;
} {
  const apiUrl = cleanEnv(process.env.VTON_API_URL);
  const apiKey = cleanEnv(process.env.HF_TOKEN) || cleanEnv(process.env.VTON_API_KEY);
  const rawProvider = cleanEnv(process.env.VTON_PROVIDER).toLowerCase();

  let provider: VtonProviderType = "custom";
  if (
    rawProvider === "fashn-hf" ||
    apiUrl.includes(".hf.space") ||
    apiUrl.includes("fashn-vton")
  ) {
    provider = "fashn-hf";
  } else if (rawProvider === "replicate" || apiUrl.includes("api.replicate.com")) {
    provider = "replicate";
  } else if (rawProvider === "fal" || apiUrl.includes("fal.run")) {
    provider = "fal";
  }

  const validApiUrl = Boolean(apiUrl) && !apiUrl.toLowerCase().includes("placeholder");
  const validApiKey = Boolean(apiKey) && !apiKey.toLowerCase().includes("placeholder");

  // Public Hugging Face Spaces hosting FASHN VTON v1.5 do not require a paid API key;
  // server-side HF_TOKEN is optional for higher ZeroGPU queue priority.
  const configured =
    provider === "fashn-hf" ? validApiUrl : validApiUrl && validApiKey;

  return { configured, provider, apiUrl, apiKey };
}

export function mapCategoryForFashn(
  catalogCategory?: string,
  override?: "auto" | FashnCategory
): FashnCategory {
  if (override && override !== "auto") {
    return override;
  }
  const c = (catalogCategory || "").toLowerCase();
  if (
    c.includes("trouser") ||
    c.includes("skirt") ||
    c.includes("pant") ||
    c.includes("jean") ||
    c.includes("short") ||
    c.includes("palazzo") ||
    c.includes("chino") ||
    c.includes("jogger") ||
    c.includes("legging") ||
    c.includes("culotte") ||
    c.includes("denim")
  ) {
    return "bottoms";
  }
  if (
    c.includes("dress") ||
    c.includes("jumpsuit") ||
    c.includes("romper") ||
    c.includes("gown") ||
    c.includes("anarkali") ||
    c.includes("one-piece") ||
    c.includes("one piece") ||
    c.includes("saree") ||
    c.includes("lehenga")
  ) {
    return "one-pieces";
  }
  return "tops";
}

function mapCategoryForLegacyVton(
  catalogCategory?: string,
  override?: "auto" | FashnCategory
): "upper_body" | "lower_body" | "dresses" {
  const fashn = mapCategoryForFashn(catalogCategory, override);
  if (fashn === "bottoms") return "lower_body";
  if (fashn === "one-pieces") return "dresses";
  return "upper_body";
}

const ALLOWED_OUTPUT_CONTENT_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "application/octet-stream",
]);

function hasUnsafeOutputPathSequence(rawPathname: string): boolean {
  const lower = rawPathname.toLowerCase();
  if (
    rawPathname.includes("\\") ||
    rawPathname.includes("..") ||
    rawPathname.includes("//") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    return true;
  }
  try {
    const decoded = decodeURIComponent(rawPathname);
    if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("//")) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

/**
 * Strictly validates a Gradio SSE output file URL against the configured
 * Hugging Face Space origin so HF_TOKEN is never forwarded to another origin.
 */
export function validateGradioOutputUrl(rawUrl: string, spaceBase: string): string {
  let parsedSpace: URL;
  let parsedOut: URL;
  try {
    parsedSpace = new URL(spaceBase.trim());
    parsedOut = new URL(rawUrl.trim());
  } catch {
    throw new VtonProviderError(
      "Invalid generated image URL returned by Virtual Try-On Space.",
      "INFERENCE_FAILED",
      502
    );
  }

  if (parsedSpace.protocol !== "https:" || parsedOut.protocol !== "https:") {
    throw new VtonProviderError(
      "Generated image URL must use HTTPS.",
      "INFERENCE_FAILED",
      502
    );
  }

  if (parsedOut.username || parsedOut.password) {
    throw new VtonProviderError(
      "Generated image URL must not contain embedded credentials.",
      "INFERENCE_FAILED",
      502
    );
  }

  const outPort = parsedOut.port || "443";
  const spacePort = parsedSpace.port || "443";
  if (outPort !== "443" || outPort !== spacePort) {
    throw new VtonProviderError(
      "Generated image URL uses an unexpected port.",
      "INFERENCE_FAILED",
      502
    );
  }

  if (parsedOut.origin !== parsedSpace.origin) {
    throw new VtonProviderError(
      "Generated image URL origin does not match configured Virtual Try-On Space.",
      "INFERENCE_FAILED",
      502
    );
  }

  const rawTrimmed = rawUrl.trim();
  const rawAfterOrigin = rawTrimmed.replace(/^https:\/\/[^/?#]+/i, "").split(/[?#]/)[0] || "";
  if (
    hasUnsafeOutputPathSequence(rawAfterOrigin) ||
    hasUnsafeOutputPathSequence(parsedOut.pathname)
  ) {
    throw new VtonProviderError(
      "Generated image URL contains an invalid path.",
      "INFERENCE_FAILED",
      502
    );
  }

  if (
    !parsedOut.pathname.startsWith("/gradio_api/file=") &&
    !parsedOut.pathname.startsWith("/file=")
  ) {
    throw new VtonProviderError(
      "Generated image URL path is not a valid Gradio file endpoint.",
      "INFERENCE_FAILED",
      502
    );
  }

  return parsedOut.toString();
}

export async function readResponseBytesWithLimit(
  res: Response,
  maxBytes: number,
  label = "generated image"
): Promise<Buffer> {
  const rawContentLength = res.headers.get("content-length");
  if (rawContentLength !== null && rawContentLength.trim() !== "") {
    const contentLength = Number(rawContentLength);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      await res.body?.cancel().catch(() => {});
      throw new VtonProviderError(
        `The ${label} exceeded the maximum allowed size.`,
        "INFERENCE_FAILED",
        413
      );
    }
  }

  if (!res.body || typeof res.body.getReader !== "function") {
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > maxBytes) {
      throw new VtonProviderError(
        `The ${label} exceeded the maximum allowed size.`,
        "INFERENCE_FAILED",
        413
      );
    }
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new VtonProviderError(
          `The ${label} exceeded the maximum allowed size.`,
          "INFERENCE_FAILED",
          413
        );
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes);
}

function validateOutputContentType(contentTypeHeader: string | null): void {
  if (!contentTypeHeader) return;
  const mediaType = contentTypeHeader.split(";")[0]?.trim().toLowerCase() || "";
  if (!mediaType) return;
  if (!ALLOWED_OUTPUT_CONTENT_TYPES.has(mediaType)) {
    throw new VtonProviderError(
      "Generated try-on response returned an unsupported content type.",
      "INFERENCE_FAILED",
      502
    );
  }
}

async function resolveImageBinary(
  sourceUrl: string,
  existingBuffer?: Buffer,
  label = "image"
): Promise<{ buffer: Buffer; mimeType: string; fileName: string }> {
  if (existingBuffer && existingBuffer.byteLength > 0) {
    const valid = validateImageBuffer(existingBuffer, { requireDimensions: false });
    if (!valid.ok) {
      throw new VtonProviderError(`${label}: ${valid.error}`, "INVALID_INPUT", valid.status);
    }
    return {
      buffer: existingBuffer,
      mimeType: valid.info.mimeType,
      fileName: `${label}.${valid.info.ext}`,
    };
  }

  // Handle local public assets securely without looping back to localhost HTTP
  if (sourceUrl.startsWith("/images/")) {
    const rel = sourceUrl.replace(/^\/+/, "");
    const safePath = path.resolve(process.cwd(), "public", rel);
    const publicRoot = path.resolve(process.cwd(), "public", "images");
    if (!safePath.startsWith(publicRoot)) {
      throw new VtonProviderError(`Invalid local ${label} path.`, "INVALID_INPUT", 400);
    }
    const buf = await fs.readFile(safePath);
    const valid = validateImageBuffer(buf, { requireDimensions: false });
    if (!valid.ok) {
      throw new VtonProviderError(`${label}: ${valid.error}`, "INVALID_INPUT", 400);
    }
    return {
      buffer: buf,
      mimeType: valid.info.mimeType,
      fileName: `${label}.${valid.info.ext}`,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(sourceUrl);
  } catch {
    throw new VtonProviderError(`Invalid ${label} URL.`, "INVALID_INPUT", 400);
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new VtonProviderError(`Unsupported protocol for ${label}.`, "INVALID_INPUT", 400);
  }

  if (isBlockedPrivateHost(parsed.hostname)) {
    // Allow reading StitchFits' own /images/* paths only from loopback origins
    if (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      parsed.pathname.startsWith("/images/")
    ) {
      return resolveImageBinary(parsed.pathname, undefined, label);
    }
    throw new VtonProviderError(`Disallowed host for ${label}.`, "INVALID_INPUT", 400);
  }

  let currentUrl = parsed.toString();
  const initialCheck = validateTrustedVtonFetchUrl(currentUrl);
  if (!initialCheck.ok) {
    throw new VtonProviderError(`Disallowed host or path for ${label}.`, "INVALID_INPUT", 400);
  }
  currentUrl = initialCheck.url;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    let res: Response | null = null;
    for (let hop = 0; hop <= 2; hop++) {
      res = await fetch(currentUrl, {
        signal: controller.signal,
        redirect: "manual",
      });
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location || hop === 2) {
          throw new VtonProviderError(
            `Blocked redirect while retrieving ${label}.`,
            "INVALID_INPUT",
            400
          );
        }
        const nextUrl = new URL(location, currentUrl).toString();
        const redirectCheck = validateTrustedVtonFetchUrl(nextUrl);
        if (!redirectCheck.ok) {
          throw new VtonProviderError(
            `Disallowed redirect host for ${label}.`,
            "INVALID_INPUT",
            400
          );
        }
        currentUrl = redirectCheck.url;
        continue;
      }
      break;
    }

    if (!res || !res.ok) {
      throw new VtonProviderError(
        `Could not retrieve ${label} (HTTP ${res?.status ?? 0}).`,
        "INVALID_INPUT",
        400
      );
    }
    const contentLength = Number(res.headers.get("content-length") || "0");
    if (contentLength > VTON_MAX_IMAGE_BYTES) {
      throw new VtonProviderError(`${label} exceeds maximum allowed size.`, "INVALID_INPUT", 413);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.byteLength > VTON_MAX_IMAGE_BYTES) {
      throw new VtonProviderError(`${label} exceeds maximum allowed size.`, "INVALID_INPUT", 413);
    }
    const valid = validateImageBuffer(buf, { requireDimensions: false });
    if (!valid.ok) {
      throw new VtonProviderError(`${label}: ${valid.error}`, "INVALID_INPUT", 400);
    }
    return {
      buffer: buf,
      mimeType: valid.info.mimeType,
      fileName: `${label}.${valid.info.ext}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function classifyGradioError(rawMessage: string, httpStatus?: number): VtonProviderError {
  const lower = rawMessage.toLowerCase();

  if (httpStatus === 401 || httpStatus === 403 || lower.includes("unauthorized") || lower.includes("invalid token")) {
    return new VtonProviderError(
      "Hugging Face Space authentication failed. Check server-side HF_TOKEN configuration.",
      "AUTH_FAILED",
      502
    );
  }

  if (
    lower.includes("exceeded your gpu quota") ||
    lower.includes("zerogpu quota") ||
    lower.includes("gpu quota") ||
    lower.includes("quota exceeded") ||
    httpStatus === 429
  ) {
    return new VtonProviderError(
      "Hugging Face ZeroGPU free quota is temporarily exhausted. Your STITCHFITS daily allowance was NOT deducted — please retry later or configure a server-side HF_TOKEN.",
      "QUOTA_EXHAUSTED",
      429
    );
  }

  if (lower.includes("queue is full") || lower.includes("max_size") || lower.includes("too many requests")) {
    return new VtonProviderError(
      "The FASHN VTON v1.5 GPU queue is currently full. Please wait a moment and try again.",
      "QUEUE_FULL",
      503
    );
  }

  if (
    httpStatus === 404 ||
    httpStatus === 502 ||
    httpStatus === 503 ||
    httpStatus === 504 ||
    lower.includes("sleeping") ||
    lower.includes("building") ||
    lower.includes("paused") ||
    lower.includes("runtime error") ||
    lower.includes("cuda is not available")
  ) {
    return new VtonProviderError(
      "FASHN VTON v1.5 Hugging Face Space is temporarily unavailable or waking up. Your daily quota was NOT deducted — please retry shortly.",
      "SPACE_UNAVAILABLE",
      503
    );
  }

  return new VtonProviderError(
    rawMessage || "Virtual Try-On inference failed on FASHN VTON v1.5.",
    "INFERENCE_FAILED",
    502
  );
}

async function runFashnHuggingFaceTryOn(
  input: VtonSubmissionInput,
  baseUrl: string,
  hfToken: string
): Promise<VtonSubmissionResult> {
  const spaceBase = baseUrl.replace(/\/+$/, "");
  const authHeaders: Record<string, string> = hfToken
    ? { Authorization: `Bearer ${hfToken}` }
    : {};

  // 1. Resolve and validate both person & garment binary images
  const [personBin, garmentBin] = await Promise.all([
    resolveImageBinary(input.personImageUrl, input.personImageBuffer, "person"),
    resolveImageBinary(input.garmentImageUrl, undefined, "garment"),
  ]);

  // 2. Upload both binaries via documented Gradio /gradio_api/upload endpoint
  const uploadForm = new FormData();
  uploadForm.append(
    "files",
    new Blob([new Uint8Array(personBin.buffer)], { type: personBin.mimeType }),
    personBin.fileName
  );
  uploadForm.append(
    "files",
    new Blob([new Uint8Array(garmentBin.buffer)], { type: garmentBin.mimeType }),
    garmentBin.fileName
  );

  const upController = new AbortController();
  const upTimer = setTimeout(() => upController.abort(), 25_000);
  let uploadedPaths: string[];
  try {
    const upRes = await fetch(`${spaceBase}/gradio_api/upload`, {
      method: "POST",
      headers: authHeaders,
      body: uploadForm,
      signal: upController.signal,
    });
    if (!upRes.ok) {
      const txt = await upRes.text().catch(() => "");
      throw classifyGradioError(txt || `Upload failed with HTTP ${upRes.status}`, upRes.status);
    }
    uploadedPaths = (await upRes.json()) as string[];
    if (!Array.isArray(uploadedPaths) || uploadedPaths.length < 2) {
      throw new VtonProviderError(
        "Hugging Face Space did not accept uploaded input images.",
        "SPACE_UNAVAILABLE",
        503
      );
    }
  } catch (err) {
    if (err instanceof VtonProviderError) throw err;
    if ((err as { name?: string })?.name === "AbortError") {
      throw new VtonProviderError("Timed out uploading images to FASHN VTON Space.", "TIMEOUT", 504);
    }
    throw new VtonProviderError(
      err instanceof Error ? err.message : "Network interruption uploading images to Hugging Face Space.",
      "SPACE_UNAVAILABLE",
      503
    );
  } finally {
    clearTimeout(upTimer);
  }

  // 3. Submit documented /gradio_api/call/try_on request
  const category = mapCategoryForFashn(input.category, input.fashnCategory);
  const garmentPhotoType: FashnGarmentPhotoType =
    input.garmentPhotoType === "flat-lay" ? "flat-lay" : "model";
  const numTimesteps = Math.min(Math.max(Math.round(input.numTimesteps ?? 30), 10), 50);
  const guidanceScale = Math.min(Math.max(Number(input.guidanceScale ?? 1.5), 1.0), 3.0);
  const seed = Number.isFinite(input.seed) && (input.seed as number) >= 0 ? Math.round(input.seed!) : 42;
  const segmentationFree = input.segmentationFree !== false;

  const callController = new AbortController();
  const callTimer = setTimeout(() => callController.abort(), 20_000);
  let eventId = "";
  try {
    const callRes = await fetch(`${spaceBase}/gradio_api/call/try_on`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        data: [
          {
            path: uploadedPaths[0],
            orig_name: personBin.fileName,
            mime_type: personBin.mimeType,
            meta: { _type: "gradio.FileData" },
          },
          {
            path: uploadedPaths[1],
            orig_name: garmentBin.fileName,
            mime_type: garmentBin.mimeType,
            meta: { _type: "gradio.FileData" },
          },
          category,
          garmentPhotoType,
          numTimesteps,
          guidanceScale,
          seed,
          segmentationFree,
        ],
      }),
      signal: callController.signal,
    });

    if (!callRes.ok) {
      const txt = await callRes.text().catch(() => "");
      throw classifyGradioError(txt || `Queue submit failed with HTTP ${callRes.status}`, callRes.status);
    }

    const callJson = (await callRes.json()) as { event_id?: string };
    if (!callJson?.event_id) {
      throw new VtonProviderError("Hugging Face Space did not return an event_id.", "SPACE_UNAVAILABLE", 503);
    }
    eventId = callJson.event_id;
  } catch (err) {
    if (err instanceof VtonProviderError) throw err;
    throw classifyGradioError(err instanceof Error ? err.message : "Failed to queue try-on job.");
  } finally {
    clearTimeout(callTimer);
  }

  // 4. Stream SSE result from /gradio_api/call/try_on/{eventId} and immediately download output bytes
  const sseController = new AbortController();
  const sseTimer = setTimeout(() => sseController.abort(), 95_000);
  try {
    const sseRes = await fetch(`${spaceBase}/gradio_api/call/try_on/${encodeURIComponent(eventId)}`, {
      method: "GET",
      headers: authHeaders,
      signal: sseController.signal,
    });

    if (!sseRes.ok) {
      const txt = await sseRes.text().catch(() => "");
      throw classifyGradioError(txt || `Stream failed with HTTP ${sseRes.status}`, sseRes.status);
    }

    // Stream SSE incrementally and stop immediately upon complete or error event
    const sseState: {
      currentEvent: string;
      completeData: string | null;
      errorData: string | null;
    } = {
      currentEvent: "",
      completeData: null,
      errorData: null,
    };

    const processLine = (line: string) => {
      if (line.startsWith("event:")) {
        sseState.currentEvent = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        const payload = line.slice(5).trim();
        if (sseState.currentEvent === "complete") {
          sseState.completeData = payload;
        } else if (sseState.currentEvent === "error") {
          sseState.errorData = payload;
        }
      }
    };

    if (sseRes.body && typeof sseRes.body.getReader === "function") {
      const reader = sseRes.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split(/\r?\n/);
          buffer = parts.pop() || "";
          for (const line of parts) {
            processLine(line);
            if (sseState.completeData !== null || sseState.errorData !== null) {
              await reader.cancel().catch(() => {});
              break;
            }
          }
          if (sseState.completeData !== null || sseState.errorData !== null) break;
        }
        if (buffer && sseState.completeData === null && sseState.errorData === null) {
          processLine(buffer);
        }
      } finally {
        reader.releaseLock();
      }
    } else {
      const sseText = await sseRes.text();
      for (const line of sseText.split(/\r?\n/)) {
        processLine(line);
      }
    }

    const completeData = sseState.completeData;
    const errorData = sseState.errorData;

    if (errorData !== null) {
      let msg = errorData;
      try {
        const parsedErr = JSON.parse(errorData);
        msg =
          typeof parsedErr === "string"
            ? parsedErr
            : typeof parsedErr?.message === "string"
            ? parsedErr.message
            : "";
      } catch {}
      if (!msg || msg === "null") {
        throw new VtonProviderError(
          "Hugging Face ZeroGPU declined or exhausted the free GPU allocation (anonymous ZeroGPU limit reached or busy worker). Your STITCHFITS daily quota was NOT deducted — please retry later or configure a server-side HF_TOKEN.",
          "QUOTA_EXHAUSTED",
          429
        );
      }
      throw classifyGradioError(msg);
    }

    if (!completeData) {
      throw new VtonProviderError(
        "FASHN VTON v1.5 completed without returning an image output.",
        "INFERENCE_FAILED",
        502
      );
    }

    const parsedOut = JSON.parse(completeData) as Array<{ url?: string; path?: string } | null>;
    const firstFile = parsedOut?.[0];
    const rawRemoteFileUrl =
      firstFile?.url ||
      (firstFile?.path ? `${spaceBase}/gradio_api/file=${firstFile.path}` : "");

    if (!rawRemoteFileUrl) {
      throw new VtonProviderError(
        "Missing generated image reference in FASHN VTON output.",
        "INFERENCE_FAILED",
        502
      );
    }

    // Strict origin, scheme, port, credential, and Gradio file-path check before
    // sending HF_TOKEN authorization headers.
    const remoteFileUrl = validateGradioOutputUrl(rawRemoteFileUrl, spaceBase);

    // Immediate binary fetch before temporary Gradio file cache expires; never follow redirects.
    const imgRes = await fetch(remoteFileUrl, {
      headers: authHeaders,
      signal: sseController.signal,
      redirect: "manual",
    });

    if (imgRes.status >= 300 && imgRes.status < 400) {
      await imgRes.body?.cancel().catch(() => {});
      throw new VtonProviderError(
        "Generated output download attempted an unexpected redirect.",
        "INFERENCE_FAILED",
        502
      );
    }

    if (!imgRes.ok) {
      await imgRes.body?.cancel().catch(() => {});
      throw new VtonProviderError(
        `Could not download generated output image from Space (HTTP ${imgRes.status}).`,
        "INFERENCE_FAILED",
        502
      );
    }

    validateOutputContentType(imgRes.headers.get("content-type"));

    const outputBuffer = await readResponseBytesWithLimit(
      imgRes,
      VTON_MAX_IMAGE_BYTES,
      "generated try-on image"
    );
    const validOutput = validateImageBuffer(outputBuffer, { requireDimensions: false, minDimension: 64 });
    if (!validOutput.ok) {
      throw new VtonProviderError(
        "Generated try-on image failed output format verification.",
        "INFERENCE_FAILED",
        502
      );
    }

    // Strict SHA-256 non-echo verification: reject unchanged person input returned as output
    const personHash = crypto.createHash("sha256").update(personBin.buffer).digest("hex");
    const outputHash = crypto.createHash("sha256").update(outputBuffer).digest("hex");
    if (personHash === outputHash) {
      throw new VtonProviderError(
        "FASHN VTON returned an unchanged copy of the input image. Your daily quota was NOT deducted.",
        "INFERENCE_FAILED",
        502
      );
    }

    return {
      providerName: "fashn-hf",
      providerJobId: eventId,
      status: "completed",
      outputImageUrl: remoteFileUrl,
      outputImageBuffer: outputBuffer,
      outputMimeType: validOutput.info.mimeType,
    };
  } catch (err) {
    if (err instanceof VtonProviderError) throw err;
    if ((err as { name?: string })?.name === "AbortError") {
      throw new VtonProviderError(
        "FASHN VTON v1.5 generation timed out while waiting for ZeroGPU. Your daily allowance was NOT deducted — please retry.",
        "TIMEOUT",
        504
      );
    }
    throw classifyGradioError(err instanceof Error ? err.message : "Failed during ZeroGPU inference.");
  } finally {
    clearTimeout(sseTimer);
  }
}

async function fetchWithRetry(
  url: string,
  init: RequestInit,
  timeoutMs = 15_000,
  maxRetries = 2
): Promise<Response> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);

      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
          continue;
        }
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 400 * (attempt + 1)));
        continue;
      }
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error("VTON network request failed");
}

function extractOutputUrl(payload: Record<string, unknown>): string | undefined {
  if (typeof payload.output === "string") return payload.output;
  if (Array.isArray(payload.output) && typeof payload.output[0] === "string") {
    return payload.output[0];
  }
  if (typeof payload.image_url === "string") return payload.image_url;
  if (typeof payload.resultImageUrl === "string") return payload.resultImageUrl;
  const imageObj = payload.image as { url?: unknown } | undefined;
  if (imageObj && typeof imageObj.url === "string") return imageObj.url;
  return undefined;
}

export async function submitVtonJob(
  input: VtonSubmissionInput
): Promise<VtonSubmissionResult> {
  const cfg = getVtonProviderConfig();
  if (!cfg.configured) {
    throw new VtonProviderError(
      "Virtual Try-On inference provider is not configured. Set VTON_API_URL (e.g. https://fashn-ai-fashn-vton-1-5.hf.space).",
      "NOT_CONFIGURED",
      503
    );
  }

  if (cfg.provider === "fashn-hf") {
    return runFashnHuggingFaceTryOn(input, cfg.apiUrl, cfg.apiKey);
  }

  const vtonCategory = mapCategoryForLegacyVton(input.category, input.fashnCategory);

  let headers: Record<string, string>;
  let body: Record<string, unknown>;

  if (cfg.provider === "replicate") {
    headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    };
    body = {
      input: {
        human_img: input.personImageUrl,
        garm_img: input.garmentImageUrl,
        garment_des: input.garmentDescription.slice(0, 200),
        category: vtonCategory,
      },
    };
  } else if (cfg.provider === "fal") {
    headers = {
      "Content-Type": "application/json",
      Authorization: `Key ${cfg.apiKey}`,
    };
    body = {
      human_image_url: input.personImageUrl,
      garment_image_url: input.garmentImageUrl,
      description: input.garmentDescription.slice(0, 200),
      category: vtonCategory,
    };
  } else {
    headers = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.apiKey}`,
    };
    body = {
      person_image_url: input.personImageUrl,
      garment_image_url: input.garmentImageUrl,
      garment_description: input.garmentDescription.slice(0, 200),
      category: vtonCategory,
    };
  }

  const res = await fetchWithRetry(cfg.apiUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const errMsg =
      typeof data.error === "string"
        ? data.error
        : typeof data.detail === "string"
        ? data.detail
        : `VTON provider returned HTTP ${res.status}`;
    throw new VtonProviderError(errMsg, "INFERENCE_FAILED", res.status >= 500 ? 502 : res.status);
  }

  const providerJobId =
    typeof data.id === "string"
      ? data.id
      : typeof data.request_id === "string"
      ? data.request_id
      : typeof data.jobId === "string"
      ? data.jobId
      : "";

  const outputUrl = extractOutputUrl(data);
  const rawStatus = String(data.status || "").toLowerCase();

  if (outputUrl && (rawStatus === "succeeded" || rawStatus === "completed")) {
    return {
      providerName: cfg.provider,
      providerJobId: providerJobId || `sync-${Date.now()}`,
      status: "completed",
      outputImageUrl: outputUrl,
    };
  }

  if (!providerJobId) {
    throw new VtonProviderError("VTON provider did not return a trackable job ID.", "INFERENCE_FAILED", 502);
  }

  return {
    providerName: cfg.provider,
    providerJobId,
    status: rawStatus === "processing" ? "processing" : "pending",
  };
}

export async function pollVtonJob(
  providerJobId: string,
  providerName?: string | null
): Promise<VtonPollResult> {
  const cfg = getVtonProviderConfig();
  if (!cfg.configured) {
    return {
      status: "failed",
      errorMessage: "VTON provider credentials are not configured.",
    };
  }

  const activeProvider = (providerName as VtonProviderType) || cfg.provider;
  if (activeProvider === "fashn-hf") {
    return {
      status: "failed",
      errorMessage: "FASHN Hugging Face inference runs synchronously per job submission.",
    };
  }

  const baseUrl = cfg.apiUrl.replace(/\/+$/, "");

  const pollUrl =
    activeProvider === "replicate"
      ? `https://api.replicate.com/v1/predictions/${encodeURIComponent(providerJobId)}`
      : `${baseUrl}/${encodeURIComponent(providerJobId)}`;

  const headers: Record<string, string> =
    activeProvider === "fal"
      ? { Authorization: `Key ${cfg.apiKey}` }
      : { Authorization: `Bearer ${cfg.apiKey}` };

  const res = await fetchWithRetry(pollUrl, { method: "GET", headers }, 12_000, 1);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (!res.ok) {
    return {
      status: "failed",
      errorMessage: `VTON polling failed with HTTP ${res.status}`,
    };
  }

  const rawStatus = String(data.status || "").toLowerCase();
  if (rawStatus === "succeeded" || rawStatus === "completed" || rawStatus === "done") {
    const outputImageUrl = extractOutputUrl(data);
    if (!outputImageUrl) {
      return {
        status: "failed",
        errorMessage: "VTON job completed without a generated image URL.",
      };
    }
    return { status: "completed", outputImageUrl };
  }

  if (rawStatus === "failed" || rawStatus === "canceled" || rawStatus === "error") {
    return {
      status: "failed",
      errorMessage:
        typeof data.error === "string"
          ? data.error
          : "Virtual Try-On inference failed.",
    };
  }

  if (rawStatus === "processing" || rawStatus === "in_progress" || rawStatus === "starting") {
    return { status: "processing" };
  }

  return { status: "pending" };
}

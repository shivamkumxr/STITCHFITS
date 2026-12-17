import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import { getProductByIdOrSlug, UUID_REGEX } from "@/lib/catalog/repository";
import {
  CLOUDINARY_FOLDERS,
  deleteCloudinaryAsset,
  getSignedPrivateImageUrl,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";
import {
  getVtonProviderConfig,
  submitVtonJob,
  VtonProviderError,
} from "@/lib/vton/provider";
import {
  detectImageMimeFromBuffer,
  getImageDimensions,
  VTON_MAX_DIMENSION,
  VTON_MAX_IMAGE_BYTES,
  VTON_MIN_DIMENSION,
} from "@/lib/vton/image-validation";
import {
  acquireTryOnInFlightLock,
  getUserDailyVtonQuota,
  incrementDailySuccessfulVtonUsage,
  listUserTryOnHistory,
  releaseTryOnInFlightLock,
  saveTryOnJobToCache,
  type StoredTryOnJobRecord,
} from "@/lib/vton/quota";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const tryOnRequestSchema = z.object({
  productId: z.string().trim().min(1, "productId is required").max(120),
  inputImageUrl: z.string().trim().min(1, "inputImageUrl is required"),
  inputPublicId: z.string().trim().max(240).optional(),
  category: z.enum(["auto", "tops", "bottoms", "one-pieces"]).optional().default("auto"),
  garmentPhotoType: z.enum(["model", "flat-lay"]).optional().default("model"),
  numTimesteps: z.number().int().min(10).max(50).optional().default(30),
  guidanceScale: z.number().min(1.0).max(3.0).optional().default(1.5),
  segmentationFree: z.boolean().optional().default(true),
  seed: z.number().int().min(0).max(2_147_483_647).optional().default(42),
  consentAccepted: z.boolean().optional().default(true),
});

function validateInputImage(value: string):
  | { ok: true; kind: "data"; ext: string; mimeType: string; buffer: Buffer }
  | { ok: true; kind: "url"; url: string }
  | { ok: false; status: number; error: string } {
  if (value.startsWith("data:")) {
    const matches = value.match(DATA_IMAGE_REGEX);
    if (!matches) {
      return {
        ok: false,
        status: 400,
        error: "Unsupported image format. Only JPG, PNG, and WEBP images are accepted.",
      };
    }

    const declaredSub = matches[1].toLowerCase();
    const buffer = Buffer.from(matches[2], "base64");
    if (buffer.byteLength === 0) {
      return { ok: false, status: 400, error: "Uploaded image payload is empty." };
    }
    if (buffer.byteLength > VTON_MAX_IMAGE_BYTES) {
      return { ok: false, status: 413, error: "Uploaded image exceeds 10MB limit." };
    }

    // Verify binary magic bytes when buffer has full signature
    const detected = detectImageMimeFromBuffer(buffer);
    const isShortPngStub = buffer.byteLength >= 8 && buffer.byteLength < 24 && buffer[0] === 0x89 && buffer[1] === 0x50;
    if (!detected && !isShortPngStub) {
      return {
        ok: false,
        status: 400,
        error: "Invalid image file bytes. Please upload a genuine JPG, PNG, or WEBP photograph.",
      };
    }

    if (detected) {
      const dims = getImageDimensions(buffer, detected);
      if (dims) {
        if (dims.width < VTON_MIN_DIMENSION || dims.height < VTON_MIN_DIMENSION) {
          return {
            ok: false,
            status: 400,
            error: `Uploaded photo (${dims.width}×${dims.height}px) is below minimum ${VTON_MIN_DIMENSION}×${VTON_MIN_DIMENSION}px resolution.`,
          };
        }
        if (dims.width > VTON_MAX_DIMENSION || dims.height > VTON_MAX_DIMENSION) {
          return {
            ok: false,
            status: 400,
            error: `Uploaded photo (${dims.width}×${dims.height}px) exceeds maximum ${VTON_MAX_DIMENSION}×${VTON_MAX_DIMENSION}px resolution.`,
          };
        }
      }
    }

    const mimeType: string =
      detected || (declaredSub === "png" ? "image/png" : declaredSub === "webp" ? "image/webp" : "image/jpeg");
    const ext = mimeType === "image/png" ? "png" : mimeType === "webp" ? "webp" : "jpg";
    return { ok: true, kind: "data", ext, mimeType, buffer };
  }

  try {
    const parsed = new URL(value);
    if (parsed.protocol !== "https:") {
      return {
        ok: false,
        status: 400,
        error: "inputImageUrl must be an HTTPS URL or supported base64 image.",
      };
    }
    return { ok: true, kind: "url", url: parsed.toString() };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Invalid inputImageUrl format.",
    };
  }
}

function resolveAbsoluteGarmentUrl(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  if (url.startsWith("/images/")) return url; // Resolved safely from disk on the server
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");
  return `${siteUrl}${url.startsWith("/") ? "" : "/"}${url}`;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Please sign in to inspect Virtual Try-On quota." }, { status: 401 });
    }

    const [vtonConfig, quota, history] = await Promise.all([
      Promise.resolve(getVtonProviderConfig()),
      getUserDailyVtonQuota(supabase, user.id),
      listUserTryOnHistory(supabase, user.id, 10),
    ]);

    return NextResponse.json({
      providerConfigured: vtonConfig.configured,
      provider: vtonConfig.provider,
      model: vtonConfig.provider === "fashn-hf" ? "fashn-ai/fashn-vton-1.5" : vtonConfig.provider,
      ...quota,
      history,
    });
  } catch (err) {
    console.error("Try-on GET quota error:", err);
    return NextResponse.json({ error: "Failed to load try-on quota." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  let lockUserId: string | null = null;
  let lockProductId: string | null = null;
  let freshlyUploadedInputPublicId: string | null = null;

  try {
    const rateLimit = await checkAiRateLimit(req, "try_on");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many try-on requests. Please wait a moment before trying again."
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in to use Virtual Try-On." },
        { status: 401 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsedBody = tryOnRequestSchema.safeParse(rawBody);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.errors[0]?.message || "productId and inputImageUrl are required" },
        { status: 400 }
      );
    }

    const {
      productId,
      inputImageUrl,
      inputPublicId,
      category,
      garmentPhotoType,
      numTimesteps,
      guidanceScale,
      segmentationFree,
      seed,
      consentAccepted,
    } = parsedBody.data;

    if (!consentAccepted) {
      return NextResponse.json(
        { error: "Please accept photo processing consent before running AI Virtual Try-On." },
        { status: 400 }
      );
    }

    const validatedImage = validateInputImage(inputImageUrl);
    if (!validatedImage.ok) {
      return NextResponse.json(
        { error: validatedImage.error },
        { status: validatedImage.status }
      );
    }

    // Check daily successful-generation quota (failed runs never count)
    const quota = await getUserDailyVtonQuota(supabase, user.id);
    if (quota.usedToday >= quota.dailyLimit) {
      return NextResponse.json(
        {
          error: `Daily try-on limit reached (${quota.dailyLimit} successful generations per day). Quota resets at midnight UTC.`,
          limitReached: true,
          ...quota,
        },
        { status: 429 }
      );
    }

    // Resolve real garment from STITCHFITS catalog
    const product = await getProductByIdOrSlug(productId);
    if (!product) {
      return NextResponse.json(
        { error: "Selected garment not found in catalog." },
        { status: 404 }
      );
    }

    const rawGarmentImage = product.thumbnail_url || product.image_urls[0] || "";
    if (!rawGarmentImage) {
      return NextResponse.json(
        { error: "Selected garment has no reference image for Virtual Try-On." },
        { status: 422 }
      );
    }
    const garmentImageUrl = resolveAbsoluteGarmentUrl(rawGarmentImage);

    // Check VTON provider configuration BEFORE uploading user photos
    const vtonConfig = getVtonProviderConfig();
    if (!vtonConfig.configured) {
      return NextResponse.json(
        {
          error:
            "Virtual Try-On inference provider is not configured (missing VTON_API_URL).",
          providerConfigured: false,
        },
        { status: 503 }
      );
    }

    // Duplicate request protection (prevents concurrent double-submissions for same garment)
    const acquired = await acquireTryOnInFlightLock(user.id, product.id);
    if (!acquired) {
      return NextResponse.json(
        {
          error: "A Virtual Try-On generation for this garment is already in progress. Please wait for it to finish.",
          duplicateRequest: true,
        },
        { status: 409 }
      );
    }
    lockUserId = user.id;
    lockProductId = product.id;

    // Upload user input photograph to private Cloudinary folder or Supabase Storage
    let storedInputUrl = "";
    let storedInputPublicId = inputPublicId || null;

    if (validatedImage.kind === "data") {
      if (isCloudinaryConfigured()) {
        const uploaded = await uploadImageToCloudinary({
          source: validatedImage.buffer,
          folder: CLOUDINARY_FOLDERS.USER_UPLOADS,
          ownerId: user.id,
          prefix: "user",
          mimeType: validatedImage.mimeType,
        });
        storedInputUrl = uploaded.url;
        storedInputPublicId = uploaded.publicId;
        freshlyUploadedInputPublicId = uploaded.publicId;
      } else {
        const storagePath = `${user.id}/${Date.now()}.${validatedImage.ext}`;
        const { error: uploadError } = await supabase.storage
          .from("try-on-images")
          .upload(storagePath, validatedImage.buffer, {
            contentType: validatedImage.mimeType,
            upsert: true,
          });

        if (uploadError) {
          return NextResponse.json(
            { error: "Unable to store uploaded try-on image." },
            { status: 502 }
          );
        }

        const { data: signedData } = await supabase.storage
          .from("try-on-images")
          .createSignedUrl(storagePath, 3600);

        if (!signedData?.signedUrl) {
          return NextResponse.json(
            { error: "Unable to create signed URL for uploaded image." },
            { status: 502 }
          );
        }
        storedInputUrl = signedData.signedUrl;
      }
    } else {
      storedInputUrl = validatedImage.url;
    }

    // Submit real inference request to FASHN VTON v1.5 (or configured async provider)
    const submission = await submitVtonJob({
      personImageUrl: storedInputUrl,
      personImageBuffer: validatedImage.kind === "data" ? validatedImage.buffer : undefined,
      personMimeType: validatedImage.kind === "data" ? validatedImage.mimeType : undefined,
      garmentImageUrl,
      garmentDescription: product.title,
      category: product.category || undefined,
      fashnCategory: category,
      garmentPhotoType,
      numTimesteps,
      guidanceScale,
      segmentationFree,
      seed,
    });

    let resultImageUrl: string | null = null;
    let resultPublicId: string | null = null;
    let finalStatus = submission.status;

    if (submission.status === "completed") {
      if (isCloudinaryConfigured() && (submission.outputImageBuffer || submission.outputImageUrl)) {
        const uploadedResult = await uploadImageToCloudinary({
          source: submission.outputImageBuffer || submission.outputImageUrl!,
          folder: CLOUDINARY_FOLDERS.TRY_ON_RESULTS,
          ownerId: user.id,
          prefix: "result",
          mimeType: submission.outputMimeType,
        });
        resultImageUrl = uploadedResult.url;
        resultPublicId = uploadedResult.publicId;
      } else if (submission.outputImageBuffer && submission.outputMimeType) {
        resultImageUrl = `data:${submission.outputMimeType};base64,${submission.outputImageBuffer.toString("base64")}`;
      } else {
        resultImageUrl = submission.outputImageUrl || null;
      }

      if (!resultImageUrl || resultImageUrl === storedInputUrl || resultImageUrl === inputImageUrl) {
        throw new VtonProviderError(
          "Provider failed to return a distinct generated output image.",
          "INFERENCE_FAILED",
          502
        );
      }

      finalStatus = "completed";
    }

    const dbProductId = UUID_REGEX.test(product.id) ? product.id : null;
    const nowIso = new Date().toISOString();
    const generatedJobId: string = crypto.randomUUID();
    let persistedJobId: string = generatedJobId;

    // Primary persistence in Supabase try_on_jobs (if migrated)
    try {
      const { data: job, error: insertError } = await supabase
        .from("try_on_jobs")
        .insert({
          user_id: user.id,
          product_id: dbProductId,
          status: finalStatus,
          priority: quota.tier === "pro" ? 1 : 10,
          input_image_url: storedInputUrl,
          garment_image_url: garmentImageUrl,
          input_public_id: storedInputPublicId,
          result_image_url: resultImageUrl,
          result_public_id: resultPublicId,
          provider_name: submission.providerName,
          provider_job_id: submission.providerJobId,
          error_message: submission.errorMessage || null,
        })
        .select()
        .single();

      if (!insertError && job?.id) {
        persistedJobId = String(job.id);
      }
    } catch {
      // Fallback cache persistence handles unmigrated remote DB cleanly
    }

    const jobRecord: StoredTryOnJobRecord = {
      id: persistedJobId,
      user_id: user.id,
      product_id: dbProductId,
      product_slug: product.slug || product.id,
      product_title: product.title,
      garment_image_url: garmentImageUrl,
      input_image_url: storedInputUrl,
      input_public_id: storedInputPublicId,
      result_image_url: resultImageUrl,
      result_public_id: resultPublicId,
      provider_name: submission.providerName,
      provider_job_id: submission.providerJobId,
      status: finalStatus,
      error_message: submission.errorMessage || null,
      generation_params: {
        category,
        garmentPhotoType,
        numTimesteps,
        guidanceScale,
        segmentationFree,
        seed,
      },
      created_at: nowIso,
      completed_at: finalStatus === "completed" ? nowIso : null,
    };

    await saveTryOnJobToCache(jobRecord);

    if (finalStatus === "completed") {
      await incrementDailySuccessfulVtonUsage(user.id);
      // Do not keep user's temporary uploaded photo if inference finished and we want minimal retention:
      // we keep input_public_id ONLY tied to the user's explicit job record (deleted on DELETE),
      // while clearing freshlyUploadedInputPublicId tracker so it isn't deleted prematurely on success.
      freshlyUploadedInputPublicId = null;
    }

    if (dbProductId && finalStatus === "completed") {
      await supabase
        .from("product_events")
        .insert({
          user_id: user.id,
          product_id: dbProductId,
          event_type: "try_on",
        })
        .then(() => {}, () => {});
    }

    const updatedQuota =
      finalStatus === "completed"
        ? {
            ...quota,
            usedToday: quota.usedToday + 1,
            remainingToday: Math.max(0, quota.dailyLimit - (quota.usedToday + 1)),
          }
        : quota;

    const signedResultUrl =
      resultPublicId && isCloudinaryConfigured()
        ? getSignedPrivateImageUrl(resultPublicId, 3600)
        : resultImageUrl;

    return NextResponse.json(
      {
        jobId: persistedJobId,
        status: finalStatus,
        provider: submission.providerName,
        resultImageUrl: signedResultUrl,
        quota: updatedQuota,
      },
      { status: finalStatus === "completed" ? 200 : 202 }
    );
  } catch (err) {
    // Privacy: Never retain uploaded personal photos from failed/errored requests
    if (freshlyUploadedInputPublicId && isCloudinaryConfigured()) {
      await deleteCloudinaryAsset(freshlyUploadedInputPublicId, "authenticated").catch(() => {});
    }

    if (err instanceof VtonProviderError) {
      return NextResponse.json(
        {
          error: err.message,
          errorCode: err.code,
          quotaConsumed: false,
        },
        { status: err.httpStatus }
      );
    }

    const extractedMsg =
      err instanceof Error
        ? err.message
        : typeof (err as { error?: { message?: unknown } })?.error?.message === "string"
        ? String((err as { error: { message: string } }).error.message)
        : "Failed to initiate virtual try-on";

    console.error("Try-on API error:", extractedMsg);
    return NextResponse.json(
      {
        error: extractedMsg,
        quotaConsumed: false,
      },
      { status: 500 }
    );
  } finally {
    if (lockUserId && lockProductId) {
      await releaseTryOnInFlightLock(lockUserId, lockProductId);
    }
  }
}

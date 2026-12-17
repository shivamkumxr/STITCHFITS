import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  CLOUDINARY_FOLDERS,
  createSignedUploadParams,
  isCloudinaryConfigured,
  MAX_IMAGE_FILE_BYTES,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const signatureRequestSchema = z.object({
  folder: z.enum([CLOUDINARY_FOLDERS.PRODUCTS, CLOUDINARY_FOLDERS.USER_UPLOADS]),
  mimeType: z.enum(ALLOWED_IMAGE_MIME_TYPES),
  fileSizeBytes: z.number().int().positive().max(MAX_IMAGE_FILE_BYTES),
});

export async function POST(req: NextRequest) {
  try {
    const rateLimit = await checkAiRateLimit(req, "media_upload");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(
        rateLimit,
        "Too many upload signature requests. Please wait a moment."
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = signatureRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            "Invalid upload parameters. Only JPEG, PNG, and WEBP images up to 10MB are allowed.",
        },
        { status: 400 }
      );
    }

    const { folder } = parsed.data;

    // Product folder uploads are restricted to admin users
    if (folder === CLOUDINARY_FOLDERS.PRODUCTS) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "admin") {
        return NextResponse.json(
          { error: "Forbidden: Admin privileges required for product media" },
          { status: 403 }
        );
      }
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Cloudinary media storage is not configured on the server" },
        { status: 503 }
      );
    }

    const payload = createSignedUploadParams({
      folder,
      ownerId: user.id,
    });

    return NextResponse.json(payload);
  } catch (err) {
    console.error("Cloudinary signature error:", err);
    return NextResponse.json(
      { error: "Failed to create upload signature" },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { checkAiRateLimit, createRateLimitErrorResponse } from "@/lib/rate-limit";
import {
  CLOUDINARY_FOLDERS,
  deleteCloudinaryAsset,
  isCloudinaryConfigured,
} from "@/lib/cloudinary";

export const dynamic = "force-dynamic";

const deleteMediaSchema = z.object({
  publicId: z.string().trim().min(1).max(240),
  deliveryType: z.enum(["upload", "authenticated"]).default("authenticated"),
});

export async function DELETE(req: NextRequest) {
  try {
    const rateLimit = await checkAiRateLimit(req, "media_upload");
    if (!rateLimit.success) {
      return createRateLimitErrorResponse(rateLimit);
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

    const parsed = deleteMediaSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid publicId" }, { status: 400 });
    }

    const { publicId, deliveryType } = parsed.data;
    const isUserOwned =
      publicId.startsWith(`${CLOUDINARY_FOLDERS.USER_UPLOADS}/${user.id}/`) ||
      publicId.startsWith(`${CLOUDINARY_FOLDERS.TRY_ON_RESULTS}/${user.id}/`);

    if (!isUserOwned) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();

      if (!profile || profile.role !== "admin") {
        return NextResponse.json(
          { error: "Forbidden: You can only delete your own media assets" },
          { status: 403 }
        );
      }
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        { error: "Cloudinary media storage is not configured" },
        { status: 503 }
      );
    }

    const result = await deleteCloudinaryAsset(publicId, deliveryType);
    return NextResponse.json(result);
  } catch (err) {
    console.error("Cloudinary delete error:", err);
    return NextResponse.json({ error: "Failed to delete media asset" }, { status: 500 });
  }
}

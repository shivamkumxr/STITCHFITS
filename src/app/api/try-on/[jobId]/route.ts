import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { UUID_REGEX } from "@/lib/catalog/repository";
import { pollVtonJob } from "@/lib/vton/provider";
import {
  CLOUDINARY_FOLDERS,
  deleteCloudinaryAsset,
  getSignedPrivateImageUrl,
  isCloudinaryConfigured,
  uploadImageToCloudinary,
} from "@/lib/cloudinary";
import {
  deleteTryOnJobFromCache,
  getTryOnJobFromCache,
  incrementDailySuccessfulVtonUsage,
  saveTryOnJobToCache,
} from "@/lib/vton/quota";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    if (!UUID_REGEX.test(jobId)) {
      return NextResponse.json({ error: "Invalid jobId" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let job: {
      id: string;
      user_id: string;
      status: string;
      result_image_url: string | null;
      result_public_id?: string | null;
      provider_name?: string | null;
      provider_job_id?: string | null;
      error_message?: string | null;
    } | null = null;

    try {
      const { data, error } = await supabase
        .from("try_on_jobs")
        .select("*")
        .eq("id", jobId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!error && data) {
        job = data;
      }
    } catch {
      // Fallback to Redis cache
    }

    if (!job) {
      job = await getTryOnJobFromCache(user.id, jobId);
    }

    if (!job) {
      return NextResponse.json({ error: "Try-on job not found" }, { status: 404 });
    }

    if (job.status === "completed") {
      const signedResultUrl =
        job.result_public_id && isCloudinaryConfigured()
          ? getSignedPrivateImageUrl(job.result_public_id, 3600)
          : job.result_image_url;

      return NextResponse.json({
        jobId: job.id,
        status: "completed",
        resultImageUrl: signedResultUrl,
      });
    }

    if (job.status === "failed") {
      return NextResponse.json({
        jobId: job.id,
        status: "failed",
        error: job.error_message || "Virtual Try-On inference failed.",
      });
    }

    if (!job.provider_job_id) {
      return NextResponse.json({
        jobId: job.id,
        status: "failed",
        error: "Missing provider job reference.",
      });
    }

    const poll = await pollVtonJob(job.provider_job_id, job.provider_name);

    if (poll.status === "completed" && poll.outputImageUrl) {
      let finalResultUrl = poll.outputImageUrl;
      let resultPublicId: string | null = null;

      if (isCloudinaryConfigured()) {
        const uploaded = await uploadImageToCloudinary({
          source: poll.outputImageUrl,
          folder: CLOUDINARY_FOLDERS.TRY_ON_RESULTS,
          ownerId: user.id,
          prefix: "result",
        });
        finalResultUrl = uploaded.url;
        resultPublicId = uploaded.publicId;
      }

      await supabase
        .from("try_on_jobs")
        .update({
          status: "completed",
          result_image_url: finalResultUrl,
          result_public_id: resultPublicId,
        })
        .eq("id", job.id)
        .eq("user_id", user.id);

      await incrementDailySuccessfulVtonUsage(user.id);

      return NextResponse.json({
        jobId: job.id,
        status: "completed",
        resultImageUrl: finalResultUrl,
      });
    }

    if (poll.status === "failed") {
      await supabase
        .from("try_on_jobs")
        .update({
          status: "failed",
          error_message: poll.errorMessage || "Inference failed",
        })
        .eq("id", job.id)
        .eq("user_id", user.id);

      return NextResponse.json({
        jobId: job.id,
        status: "failed",
        error: poll.errorMessage || "Virtual Try-On inference failed.",
      });
    }

    if (poll.status !== job.status) {
      await supabase
        .from("try_on_jobs")
        .update({ status: poll.status })
        .eq("id", job.id)
        .eq("user_id", user.id);

      const cached = await getTryOnJobFromCache(user.id, job.id);
      if (cached) {
        await saveTryOnJobToCache({ ...cached, status: poll.status });
      }
    }

    return NextResponse.json({
      jobId: job.id,
      status: poll.status,
      resultImageUrl: null,
    });
  } catch (err) {
    console.error("Try-on poll GET error:", err);
    return NextResponse.json(
      { error: "Failed to check try-on job status" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  try {
    const { jobId } = await context.params;
    if (!UUID_REGEX.test(jobId)) {
      return NextResponse.json({ error: "Invalid jobId" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let job: {
      id: string;
      input_public_id?: string | null;
      result_public_id?: string | null;
    } | null = null;

    try {
      const { data, error } = await supabase
        .from("try_on_jobs")
        .select("id, input_public_id, result_public_id")
        .eq("id", jobId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (!error && data) {
        job = data;
      }
    } catch {
      // Fallback
    }

    if (!job) {
      job = await getTryOnJobFromCache(user.id, jobId);
    }

    if (!job) {
      return NextResponse.json({ error: "Try-on job not found" }, { status: 404 });
    }

    if (isCloudinaryConfigured()) {
      if (job.input_public_id) {
        await deleteCloudinaryAsset(job.input_public_id, "authenticated").catch(() => {});
      }
      if (job.result_public_id) {
        await deleteCloudinaryAsset(job.result_public_id, "authenticated").catch(() => {});
      }
    }

    try {
      await supabase
        .from("try_on_jobs")
        .delete()
        .eq("id", jobId)
        .eq("user_id", user.id);
    } catch {
      // Cache cleanup still runs
    }

    await deleteTryOnJobFromCache(user.id, jobId);

    return NextResponse.json({ deleted: true });
  } catch (err) {
    console.error("Try-on DELETE error:", err);
    return NextResponse.json(
      { error: "Failed to delete try-on job" },
      { status: 500 }
    );
  }
}

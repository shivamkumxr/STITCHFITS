import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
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

function getPrivilegedDbClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (
    !url ||
    !serviceKey ||
    url.includes("placeholder") ||
    serviceKey.includes("placeholder")
  ) {
    return null;
  }
  try {
    return createAdminClient();
  } catch (err) {
    console.error("[try-on/poll] Failed to initialize service-role client:", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return null;
  }
}

function logPollDbError(
  operation: string,
  error: { code?: string | null; message?: string | null } | null | undefined,
  jobId: string
): void {
  console.error("[try-on/poll] Database operation failed:", {
    operation,
    code: error?.code ?? null,
    message: error?.message ?? "unknown",
    jobId,
  });
}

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

    let foundInDb = false;
    try {
      const { data, error } = await supabase
        .from("try_on_jobs")
        .select("*")
        .eq("id", jobId)
        .eq("user_id", user.id)
        .maybeSingle();
      if (error) {
        logPollDbError("select_job", error, jobId);
      } else if (data) {
        job = data;
        foundInDb = true;
      }
    } catch (err) {
      logPollDbError(
        "select_job_exception",
        { message: err instanceof Error ? err.message : "unknown" },
        jobId
      );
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

      const completedAt = new Date().toISOString();
      let dbUpdated = false;
      let dbTransitionClaimed = false;
      let authoritativeResultUrl = finalResultUrl;
      let authoritativePublicId = resultPublicId;

      if (foundInDb) {
        const adminDb = getPrivilegedDbClient();
        if (!adminDb) {
          logPollDbError(
            "update_completed_missing_service_role",
            { message: "Service-role client unavailable for try_on_jobs update" },
            job.id
          );
        } else {
          try {
            // Atomic conditional transition: PostgreSQL row lock guarantees ONLY ONE
            // concurrent request can flip status from pending/processing -> completed.
            const { data: transitioned, error: updateErr } = await adminDb
              .from("try_on_jobs")
              .update({
                status: "completed",
                result_image_url: finalResultUrl,
                result_public_id: resultPublicId,
                completed_at: completedAt,
              })
              .eq("id", job.id)
              .eq("user_id", user.id)
              .in("status", ["pending", "processing"])
              .select("id, status, result_image_url, result_public_id")
              .maybeSingle();

            if (updateErr) {
              logPollDbError("update_completed", updateErr, job.id);
            } else if (transitioned?.id) {
              dbUpdated = true;
              dbTransitionClaimed = true;
            } else {
              // Lost the race: another request already completed (or failed) this job.
              // Clean up our redundant Cloudinary upload and return the committed row.
              if (resultPublicId && isCloudinaryConfigured()) {
                await deleteCloudinaryAsset(resultPublicId, "authenticated").catch(() => {});
              }
              const { data: existingRow, error: rereadErr } = await adminDb
                .from("try_on_jobs")
                .select("id, status, result_image_url, result_public_id, error_message")
                .eq("id", job.id)
                .eq("user_id", user.id)
                .maybeSingle();

              if (rereadErr) {
                logPollDbError("reread_after_race", rereadErr, job.id);
              } else if (existingRow) {
                if (existingRow.status === "failed") {
                  return NextResponse.json({
                    jobId: existingRow.id,
                    status: "failed",
                    error: existingRow.error_message || "Virtual Try-On inference failed.",
                    persistedToDb: true,
                    quotaAccounted: false,
                  });
                }
                authoritativeResultUrl = existingRow.result_image_url || finalResultUrl;
                authoritativePublicId = existingRow.result_public_id || null;
                dbUpdated = true;
              }
            }
          } catch (err) {
            logPollDbError(
              "update_completed_exception",
              { message: err instanceof Error ? err.message : "unknown" },
              job.id
            );
          }
        }
      }

      const cachedDone = await getTryOnJobFromCache(user.id, job.id);
      if (cachedDone && (dbTransitionClaimed || !foundInDb)) {
        await saveTryOnJobToCache({
          ...cachedDone,
          status: "completed",
          result_image_url: authoritativeResultUrl,
          result_public_id: authoritativePublicId,
          completed_at: completedAt,
        });
      }

      let quotaAccounted = false;
      let quotaWarning: string | undefined;

      // Only the winning atomic transition (or cache-only fallback gated by per-job SET NX)
      // may invoke Redis usage accounting. A DB update failure NEVER increments Redis quota.
      if (dbTransitionClaimed || !foundInDb) {
        const accounting = await incrementDailySuccessfulVtonUsage(user.id, job.id);
        quotaAccounted = dbUpdated || Boolean(accounting?.counted || accounting?.alreadyCounted);
        if (accounting?.reason === "redis_error") {
          quotaWarning = "redis_accounting_failed";
        } else if (accounting?.reason === "redis_unconfigured" && !dbUpdated) {
          quotaWarning = "quota_store_unavailable";
        }
      }

      const signedResultUrl =
        authoritativePublicId && isCloudinaryConfigured()
          ? getSignedPrivateImageUrl(authoritativePublicId, 3600)
          : authoritativeResultUrl;

      return NextResponse.json({
        jobId: job.id,
        status: "completed",
        resultImageUrl: signedResultUrl,
        persistedToDb: dbUpdated,
        quotaAccounted,
        ...(quotaWarning ? { quotaWarning } : {}),
      });
    }

    if (poll.status === "failed") {
      const failMessage = poll.errorMessage || "Inference failed";
      let dbUpdated = false;
      if (foundInDb) {
        const adminDb = getPrivilegedDbClient();
        if (!adminDb) {
          logPollDbError(
            "update_failed_missing_service_role",
            { message: "Service-role client unavailable for try_on_jobs update" },
            job.id
          );
        } else {
          try {
            const { error: updateErr } = await adminDb
              .from("try_on_jobs")
              .update({
                status: "failed",
                error_message: failMessage,
              })
              .eq("id", job.id)
              .eq("user_id", user.id)
              .in("status", ["pending", "processing"]);
            if (updateErr) {
              logPollDbError("update_failed", updateErr, job.id);
            } else {
              dbUpdated = true;
            }
          } catch (err) {
            logPollDbError(
              "update_failed_exception",
              { message: err instanceof Error ? err.message : "unknown" },
              job.id
            );
          }
        }
      }

      const cachedFail = await getTryOnJobFromCache(user.id, job.id);
      if (cachedFail && cachedFail.status !== "completed") {
        await saveTryOnJobToCache({
          ...cachedFail,
          status: "failed",
          error_message: failMessage,
        });
      }

      return NextResponse.json({
        jobId: job.id,
        status: "failed",
        error: poll.errorMessage || "Virtual Try-On inference failed.",
        persistedToDb: dbUpdated,
        quotaAccounted: false,
      });
    }

    if (poll.status !== job.status) {
      if (foundInDb) {
        const adminDb = getPrivilegedDbClient();
        if (adminDb) {
          try {
            const { error: updateErr } = await adminDb
              .from("try_on_jobs")
              .update({ status: poll.status })
              .eq("id", job.id)
              .eq("user_id", user.id)
              .eq("status", "pending");
            if (updateErr) {
              logPollDbError("update_status", updateErr, job.id);
            }
          } catch (err) {
            logPollDbError(
              "update_status_exception",
              { message: err instanceof Error ? err.message : "unknown" },
              job.id
            );
          }
        }
      }

      const cached = await getTryOnJobFromCache(user.id, job.id);
      if (cached && cached.status === "pending") {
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
      const { error: deleteErr } = await supabase
        .from("try_on_jobs")
        .delete()
        .eq("id", jobId)
        .eq("user_id", user.id);
      if (deleteErr) {
        logPollDbError("delete_job", deleteErr, jobId);
      }
    } catch (err) {
      logPollDbError(
        "delete_job_exception",
        { message: err instanceof Error ? err.message : "unknown" },
        jobId
      );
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

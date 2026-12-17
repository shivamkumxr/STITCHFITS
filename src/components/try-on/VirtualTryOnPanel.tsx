"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Upload,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Download,
  RefreshCw,
  SlidersHorizontal,
  Shield,
  Sparkles,
  ArrowRight,
  Clock,
} from "lucide-react";
import type { CuratedLook } from "@/lib/data/looks-data";
import { BeforeAfterSlider } from "@/components/try-on/BeforeAfterSlider";
import type { Product } from "@/types";

interface VirtualTryOnPanelProps {
  look?: CuratedLook;
  product?: Product;
  onTryAnotherProduct?: () => void;
}

type JobStatus =
  | "idle"
  | "uploading"
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "limit_reached";

type FashnCategoryOption = "auto" | "tops" | "bottoms" | "one-pieces";
type FashnPhotoTypeOption = "model" | "flat-lay";

interface QuotaState {
  providerConfigured: boolean;
  dailyLimit: number;
  usedToday: number;
  remainingToday: number;
  resetAt?: string;
}

interface HistoryItem {
  id: string;
  product_title?: string | null;
  product_slug?: string | null;
  input_image_url: string;
  result_image_url: string | null;
  status: string;
  created_at: string;
}

const MAX_BYTES = 10 * 1024 * 1024;
const MIN_DIM = 256;
const MAX_DIM = 4096;

export function VirtualTryOnPanel({
  look,
  product,
  onTryAnotherProduct,
}: VirtualTryOnPanelProps) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [photoDims, setPhotoDims] = useState<{ width: number; height: number } | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Generation settings mapped to documented FASHN VTON v1.5 parameters
  const [category, setCategory] = useState<FashnCategoryOption>("auto");
  const [garmentPhotoType, setGarmentPhotoType] = useState<FashnPhotoTypeOption>("model");
  const [preservePose, setPreservePose] = useState(true);
  const [numTimesteps, setNumTimesteps] = useState<number>(30);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [jobStatus, setJobStatus] = useState<JobStatus>("idle");
  const [jobId, setJobId] = useState<string | null>(null);
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"slider" | "result">("slider");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [quota, setQuota] = useState<QuotaState>({
    providerConfigured: true,
    dailyLimit: 20,
    usedToday: 0,
    remainingToday: 20,
  });
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const elapsedTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimers = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    if (elapsedTimerRef.current) {
      clearInterval(elapsedTimerRef.current);
      elapsedTimerRef.current = null;
    }
  };

  const refreshQuotaAndHistory = async () => {
    try {
      const res = await fetch("/api/try-on");
      if (!res.ok) return;
      const data = await res.json();
      setQuota({
        providerConfigured: Boolean(data.providerConfigured),
        dailyLimit: Number(data.dailyLimit || 20),
        usedToday: Number(data.usedToday || 0),
        remainingToday: Number(data.remainingToday ?? 20),
        resetAt: data.resetAt,
      });
      if (Array.isArray(data.history)) {
        setHistory(
          data.history.filter(
            (h: HistoryItem) => h.status === "completed" && Boolean(h.result_image_url)
          )
        );
      }
    } catch {
      // Silent for unauthenticated/offline views
    }
  };

  useEffect(() => {
    refreshQuotaAndHistory();
    return () => stopTimers();
  }, []);

  const validateAndLoadFile = (selected: File) => {
    setErrorMsg(null);

    if (!["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(selected.type)) {
      setErrorMsg("Unsupported file format. Please upload a JPG, JPEG, PNG, or WEBP photo.");
      return;
    }

    if (selected.size > MAX_BYTES) {
      setErrorMsg("Photo exceeds the 10MB file size limit.");
      return;
    }

    const objectUrl = URL.createObjectURL(selected);
    const probeImg = new window.Image();
    probeImg.onload = () => {
      const w = probeImg.naturalWidth;
      const h = probeImg.naturalHeight;
      if (w < MIN_DIM || h < MIN_DIM) {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(
          `Image resolution (${w}×${h}px) is too small. Please upload a clear photo at least ${MIN_DIM}×${MIN_DIM}px.`
        );
        return;
      }
      if (w > MAX_DIM || h > MAX_DIM) {
        URL.revokeObjectURL(objectUrl);
        setErrorMsg(
          `Image resolution (${w}×${h}px) exceeds ${MAX_DIM}×${MAX_DIM}px maximum.`
        );
        return;
      }

      setFile(selected);
      setPhotoDims({ width: w, height: h });
      setPreview(objectUrl);
      setResultImage(null);
      setJobId(null);
      setJobStatus("idle");

      const reader = new FileReader();
      reader.onloadend = () => {
        setBase64Image(reader.result as string);
      };
      reader.readAsDataURL(selected);
    };
    probeImg.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      setErrorMsg("Could not read this image file. Please try another JPG, PNG, or WEBP image.");
    };
    probeImg.src = objectUrl;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) validateAndLoadFile(selected);
  };

  const handleClearUploadedPhoto = () => {
    setFile(null);
    setPreview(null);
    setPhotoDims(null);
    setBase64Image(null);
    setResultImage(null);
    setJobStatus("idle");
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startPollingJob = (createdJobId: string) => {
    if (pollTimerRef.current) clearInterval(pollTimerRef.current);
    let attempts = 0;

    pollTimerRef.current = setInterval(async () => {
      attempts += 1;
      try {
        const res = await fetch(`/api/try-on/${encodeURIComponent(createdJobId)}`);
        const data = await res.json();

        if (!res.ok) {
          stopTimers();
          setJobStatus("failed");
          setErrorMsg(data.error || "Unable to verify try-on job status.");
          setIsSubmitting(false);
          return;
        }

        if (data.status === "completed" && data.resultImageUrl) {
          stopTimers();
          setJobStatus("completed");
          setResultImage(data.resultImageUrl);
          setIsSubmitting(false);
          refreshQuotaAndHistory();
          return;
        }

        if (data.status === "failed") {
          stopTimers();
          setJobStatus("failed");
          setErrorMsg(data.error || "Virtual Try-On inference failed.");
          setIsSubmitting(false);
          return;
        }

        setJobStatus(data.status === "processing" ? "processing" : "pending");

        if (attempts >= 40) {
          stopTimers();
          setJobStatus("failed");
          setErrorMsg("Try-On inference timed out. Your daily quota was not deducted.");
          setIsSubmitting(false);
        }
      } catch {
        stopTimers();
        setJobStatus("failed");
        setErrorMsg("Network interruption while checking try-on status.");
        setIsSubmitting(false);
      }
    }, 2500);
  };

  const handleSubmitTryOn = async () => {
    if (isSubmitting) return;
    if (!file && !base64Image) {
      setErrorMsg("Please upload your photograph first.");
      return;
    }
    if (!product?.id) {
      setJobStatus("failed");
      setErrorMsg("Select a garment from the STITCHFITS catalog first.");
      return;
    }
    if (!consentAccepted) {
      setErrorMsg("Please accept the photo privacy notice before generating.");
      return;
    }

    stopTimers();
    setIsSubmitting(true);
    setErrorMsg(null);
    setResultImage(null);
    setElapsedSeconds(0);
    setJobStatus("uploading");

    elapsedTimerRef.current = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    try {
      const inputImageUrl = base64Image || "";

      setJobStatus("processing");

      const response = await fetch("/api/try-on", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          inputImageUrl,
          category,
          garmentPhotoType,
          numTimesteps,
          guidanceScale: 1.5,
          segmentationFree: preservePose,
          consentAccepted,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        stopTimers();
        if (data.limitReached) {
          setJobStatus("limit_reached");
          setErrorMsg(data.error || "Daily limit reached.");
        } else {
          setJobStatus("failed");
          setErrorMsg(data.error || "Failed to run FASHN VTON v1.5 generation.");
        }
        setIsSubmitting(false);
        return;
      }

      setJobId(data.jobId);
      if (data.quota) {
        setQuota((prev) => ({
          ...prev,
          dailyLimit: Number(data.quota.dailyLimit ?? prev.dailyLimit),
          usedToday: Number(data.quota.usedToday ?? prev.usedToday),
          remainingToday: Number(data.quota.remainingToday ?? prev.remainingToday),
        }));
      }

      if (data.status === "completed" && data.resultImageUrl) {
        stopTimers();
        setJobStatus("completed");
        setResultImage(data.resultImageUrl);
        setViewMode("slider");
        setIsSubmitting(false);
        refreshQuotaAndHistory();
        return;
      }

      setJobStatus(data.status === "processing" ? "processing" : "pending");
      startPollingJob(data.jobId);
    } catch (err) {
      stopTimers();
      setJobStatus("failed");
      setErrorMsg(
        err instanceof Error ? err.message : "Network interruption while contacting Virtual Try-On."
      );
      setIsSubmitting(false);
    }
  };

  const handleDownloadResult = async () => {
    if (!resultImage) return;
    const fileSlug = (product?.slug || product?.id || "garment").replace(/[^a-zA-Z0-9_-]/g, "");
    try {
      const res = await fetch(resultImage);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `stitchfits-vton-${fileSlug}.webp`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(resultImage, "_blank", "noopener,noreferrer");
    }
  };

  const handleDeleteJob = async (targetId: string) => {
    await fetch(`/api/try-on/${encodeURIComponent(targetId)}`, { method: "DELETE" }).catch(
      () => {}
    );
    if (targetId === jobId) {
      setJobId(null);
      setResultImage(null);
      setJobStatus("idle");
    }
    setHistory((prev) => prev.filter((item) => item.id !== targetId));
  };

  const garmentImgUrl = product?.thumbnail_url || product?.image_urls?.[0] || "";

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E8E4DD] rounded-2xl p-4 sm:p-6 shadow-xs">
        {/* Header + Daily Quota Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E8E4DD]">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#444C3D]" />
              <h2 className="text-sm sm:text-base font-medium text-[#141414]">
                {look ? `AI Virtual Try-On · ${look.title}` : "AI Virtual Try-On Studio"}
              </h2>
            </div>
            <p className="text-xs text-[#736D66] mt-0.5">
              Powered by FASHN VTON v1.5 (Apache 2.0) · Live Hugging Face ZeroGPU inference
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono bg-[#F4F2EE] border border-[#E8E4DD] px-3 py-1 rounded-full text-[#141414]">
              <Clock className="w-3 h-3 text-[#444C3D]" />
              Remaining today: <strong>{quota.remainingToday}</strong> / {quota.dailyLimit}
            </span>
          </div>
        </div>

        {/* Selected Product Banner */}
        {product && (
          <div className="mt-4 flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FAFAF8] border border-[#E8E4DD]">
            <div className="flex items-center gap-3 min-w-0">
              {garmentImgUrl && (
                <div className="relative w-12 h-16 rounded-lg overflow-hidden bg-white border border-[#E8E4DD] flex-shrink-0">
                  <Image
                    src={garmentImgUrl}
                    alt={product.title}
                    fill
                    className="object-cover"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-[#736D66]">
                  Selected Garment · {product.category || "Apparel"}
                </p>
                <p className="text-xs sm:text-sm font-medium text-[#141414] truncate">
                  {product.title}
                </p>
                <p className="text-[11px] text-[#736D66]">{product.brand}</p>
              </div>
            </div>

            {onTryAnotherProduct ? (
              <button
                type="button"
                onClick={onTryAnotherProduct}
                className="flex-shrink-0 text-[11px] font-medium text-[#141414] underline underline-offset-2 hover:text-[#736D66]"
              >
                Change piece
              </button>
            ) : (
              <Link
                href="/search"
                className="flex-shrink-0 text-[11px] font-medium text-[#141414] underline underline-offset-2 hover:text-[#736D66]"
              >
                Switch product
              </Link>
            )}
          </div>
        )}

        {/* Main 2-Column Workspace */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          {/* LEFT: Photo Upload + Settings + Consent */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-medium text-[#736D66] uppercase tracking-wider">
                1. Your Full-Body Photo
              </label>
              {preview && (
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isSubmitting}
                    className="text-[11px] font-medium text-[#141414] underline underline-offset-2 hover:text-[#736D66]"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleClearUploadedPhoto}
                    disabled={isSubmitting}
                    className="text-[11px] text-[#736D66] hover:text-red-600"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) validateAndLoadFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`relative border-2 border-dashed rounded-xl p-4 flex flex-col items-center justify-center text-center bg-[#FAFAF8] cursor-pointer min-h-[260px] transition-colors ${
                isDragging
                  ? "border-[#141414] bg-[#F4F2EE]"
                  : "border-[#E8E4DD] hover:border-[#141414]"
              }`}
            >
              {preview ? (
                <div className="space-y-2 w-full">
                  <div className="relative w-full max-w-[240px] aspect-[3/4] mx-auto rounded-lg overflow-hidden border border-[#E8E4DD] bg-white">
                    <Image
                      src={preview}
                      alt="Uploaded portrait preview"
                      fill
                      className="object-contain object-top"
                    />
                  </div>
                  {photoDims && (
                    <p className="text-[10px] font-mono text-[#736D66]">
                      {photoDims.width}×{photoDims.height}px · Ready for FASHN VTON v1.5
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-[#736D66] mb-2" />
                  <span className="text-xs font-medium text-[#141414]">
                    Drag & drop or click to upload portrait
                  </span>
                  <span className="text-[11px] text-[#736D66] mt-1 max-w-[260px]">
                    JPG, JPEG, PNG, or WEBP (max 10MB, min 256×256px)
                  </span>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/jpg,image/png,image/webp"
                onChange={handleFileChange}
                className="sr-only"
              />
            </div>

            {/* Photo Requirements Guide */}
            <div className="p-3 rounded-xl bg-[#FAFAF8] border border-[#E8E4DD] text-[11px] text-[#736D66] space-y-1">
              <p className="font-medium text-[#141414]">Photo Guidelines for Best Accuracy:</p>
              <p>• Stand upright facing the camera in clear lighting with minimal obstructions.</p>
              <p>• Include shoulders down to knees/ankles for tops, bottoms, and dresses.</p>
            </div>

            {/* Supported FASHN VTON v1.5 Parameters */}
            <div className="border border-[#E8E4DD] rounded-xl p-3 space-y-3 bg-white">
              <button
                type="button"
                onClick={() => setShowAdvanced((s) => !s)}
                className="w-full flex items-center justify-between text-xs font-medium text-[#141414]"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#736D66]" />
                  2. Generation Settings (FASHN VTON v1.5)
                </span>
                <span className="text-[11px] text-[#736D66]">{showAdvanced ? "Hide" : "Customize"}</span>
              </button>

              {showAdvanced && (
                <div className="space-y-3 pt-2 border-t border-[#F4F2EE] text-xs">
                  <div>
                    <label className="block text-[11px] text-[#736D66] mb-1">
                      Garment Category
                    </label>
                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: "auto", label: "Auto" },
                          { id: "tops", label: "Tops" },
                          { id: "bottoms", label: "Bottoms" },
                          { id: "one-pieces", label: "One-Piece" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCategory(opt.id)}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-colors ${
                            category === opt.id
                              ? "bg-[#141414] text-white border-[#141414]"
                              : "bg-[#FAFAF8] text-[#141414] border-[#E8E4DD] hover:border-[#141414]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-[#736D66] mb-1">
                        Garment Shot Type
                      </label>
                      <select
                        value={garmentPhotoType}
                        onChange={(e) => setGarmentPhotoType(e.target.value as FashnPhotoTypeOption)}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8E4DD] bg-[#FAFAF8] text-xs text-[#141414]"
                      >
                        <option value="model">Model-worn</option>
                        <option value="flat-lay">Flat-lay product</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#736D66] mb-1">
                        Quality / Steps
                      </label>
                      <select
                        value={numTimesteps}
                        onChange={(e) => setNumTimesteps(Number(e.target.value))}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-[#E8E4DD] bg-[#FAFAF8] text-xs text-[#141414]"
                      >
                        <option value={25}>Fast (25 steps)</option>
                        <option value={30}>Balanced (30 steps)</option>
                        <option value={50}>High Detail (50 steps)</option>
                      </select>
                    </div>
                  </div>

                  <label className="flex items-start gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={preservePose}
                      onChange={(e) => setPreservePose(e.target.checked)}
                      className="mt-0.5 accent-[#141414]"
                    />
                    <span className="text-[11px] text-[#736D66] leading-snug">
                      Preserve original pose &amp; body features (`segmentation_free` maskless mode)
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Privacy Consent Checkbox */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#FAFAF8] border border-[#E8E4DD] cursor-pointer">
              <input
                type="checkbox"
                checked={consentAccepted}
                onChange={(e) => {
                  setConsentAccepted(e.target.checked);
                  if (e.target.checked && errorMsg?.includes("consent")) {
                    setErrorMsg(null);
                  }
                }}
                className="mt-0.5 accent-[#141414]"
              />
              <span className="text-[11px] text-[#736D66] leading-relaxed">
                <span className="inline-flex items-center gap-1 font-medium text-[#141414]">
                  <Shield className="w-3 h-3 text-[#444C3D]" />
                  Photo Privacy Consent:
                </span>{" "}
                I consent to processing my photo via FASHN VTON v1.5 and storing the generated result privately under my account until I delete it.
              </span>
            </label>
          </div>

          {/* RIGHT: Result Display + Comparison + Actions */}
          <div className="flex flex-col justify-between space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-[#736D66] uppercase tracking-wider">
                3. AI Generated Result
              </span>
              {jobStatus === "completed" && resultImage && preview && (
                <div className="inline-flex rounded-full bg-[#F4F2EE] p-0.5 border border-[#E8E4DD]">
                  <button
                    type="button"
                    onClick={() => setViewMode("slider")}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
                      viewMode === "slider" ? "bg-[#141414] text-white" : "text-[#736D66]"
                    }`}
                  >
                    Compare
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("result")}
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-medium transition-colors ${
                      viewMode === "result" ? "bg-[#141414] text-white" : "text-[#736D66]"
                    }`}
                  >
                    Result Only
                  </button>
                </div>
              )}
            </div>

            <div className="border border-[#E8E4DD] rounded-xl bg-[#FAFAF8] min-h-[340px] flex items-center justify-center p-4 text-center">
              {jobStatus === "idle" && (
                <div className="max-w-xs space-y-2">
                  <p className="text-xs font-medium text-[#141414]">
                    Ready to generate with FASHN VTON v1.5
                  </p>
                  <p className="text-[11px] text-[#736D66] leading-relaxed">
                    Upload your photo, accept consent, and click &ldquo;Generate Try-On&rdquo;. Real GPU inference typically takes 25–45 seconds; failed runs never count against your 20/day allowance.
                  </p>
                  {errorMsg && (
                    <p className="text-[11px] text-red-600 pt-2">{errorMsg}</p>
                  )}
                </div>
              )}

              {(jobStatus === "uploading" || jobStatus === "pending" || jobStatus === "processing") && (
                <div className="space-y-3 max-w-xs">
                  <div className="w-7 h-7 border-2 border-[#141414] border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-medium text-[#141414]">
                    {jobStatus === "uploading"
                      ? "Validating & uploading photo securely..."
                      : "Running FASHN VTON v1.5 on Hugging Face ZeroGPU..."}
                  </p>
                  <p className="text-[11px] font-mono text-[#736D66]">
                    Elapsed: {elapsedSeconds}s · Non-blocking session
                  </p>
                </div>
              )}

              {jobStatus === "completed" && resultImage && (
                <div className="w-full space-y-3">
                  {viewMode === "slider" && preview ? (
                    <BeforeAfterSlider beforeSrc={preview} afterSrc={resultImage} />
                  ) : (
                    <div className="relative w-full max-w-[340px] aspect-[3/4] mx-auto rounded-xl overflow-hidden border border-[#E8E4DD] bg-white">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resultImage}
                        alt="Generated try-on result"
                        className="w-full h-full object-contain object-top"
                      />
                      <span className="absolute bottom-2.5 left-2.5 bg-white/90 px-2.5 py-1 rounded-full text-[10px] font-medium inline-flex items-center gap-1 text-[#141414] border border-[#E8E4DD]">
                        <CheckCircle2 className="w-3 h-3 text-[#444C3D]" />
                        FASHN VTON v1.5 Output
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleDownloadResult}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#141414] text-white text-[11px] font-medium hover:bg-[#2A2A2A] transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                    <button
                      type="button"
                      onClick={handleSubmitTryOn}
                      disabled={isSubmitting}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E8E4DD] bg-white text-[#141414] text-[11px] font-medium hover:border-[#141414] transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      Retry
                    </button>
                    {jobId && (
                      <button
                        type="button"
                        onClick={() => handleDeleteJob(jobId)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E8E4DD] bg-white text-[#736D66] text-[11px] hover:text-red-600 hover:border-red-300 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              )}

              {jobStatus === "failed" && (
                <div className="space-y-2.5 text-center p-3 max-w-xs">
                  <AlertCircle className="w-6 h-6 text-red-600 mx-auto" />
                  <p className="text-xs font-medium text-[#141414]">Try-On Unavailable</p>
                  <p className="text-[11px] text-[#736D66] leading-relaxed">
                    {errorMsg || "Unable to complete Virtual Try-On right now."}
                  </p>
                  <p className="text-[10px] text-[#444C3D] font-medium">
                    Failed attempts do not consume your daily allowance.
                  </p>
                </div>
              )}

              {jobStatus === "limit_reached" && (
                <div className="space-y-2.5 text-center p-4 max-w-xs">
                  <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
                  <p className="text-xs font-medium text-[#141414]">Daily Limit Reached</p>
                  <p className="text-[11px] text-[#736D66] leading-relaxed">
                    {errorMsg ||
                      `You have completed ${quota.dailyLimit} successful generations today. Quota resets at midnight UTC.`}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={!preview || !consentAccepted || isSubmitting}
                onClick={handleSubmitTryOn}
                className="w-full py-3 px-4 bg-[#141414] hover:bg-[#2A2A2A] disabled:opacity-40 text-white text-xs font-medium rounded-xl transition-colors"
              >
                {isSubmitting ? "Generating AI Try-On..." : "Generate Try-On"}
              </button>

              <p className="text-[10px] text-[#8C867E] text-center leading-relaxed">
                Free ZeroGPU availability on Hugging Face fluctuates with community demand; 20 daily runs is the application cap and is not guaranteed during ZeroGPU peaks.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Saved Results History */}
      {history.length > 0 && (
        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs sm:text-sm font-medium text-[#141414]">
              Your Recent AI Try-On History
            </h3>
            <Link
              href="/account"
              className="inline-flex items-center gap-1 text-[11px] text-[#736D66] hover:text-[#141414]"
            >
              Manage in Account
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {history.map((item) => (
              <div
                key={item.id}
                className="border border-[#E8E4DD] rounded-xl overflow-hidden bg-[#FAFAF8] flex flex-col"
              >
                {item.result_image_url && (
                  <button
                    type="button"
                    onClick={() => {
                      setJobId(item.id);
                      setPreview(item.input_image_url);
                      setResultImage(item.result_image_url);
                      setJobStatus("completed");
                      setViewMode("slider");
                    }}
                    className="relative aspect-[3/4] w-full bg-white overflow-hidden"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.result_image_url}
                      alt={item.product_title || "Try-on result"}
                      className="w-full h-full object-cover object-top"
                    />
                  </button>
                )}
                <div className="p-2 flex items-center justify-between gap-1 text-[10px]">
                  <span className="truncate text-[#141414] font-medium">
                    {item.product_title || "Saved Try-On"}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteJob(item.id)}
                    aria-label="Delete saved result"
                    className="text-[#736D66] hover:text-red-600 flex-shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

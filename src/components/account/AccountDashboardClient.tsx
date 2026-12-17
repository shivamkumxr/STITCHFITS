"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Heart, Trash2, Check, Sparkles, Camera, ArrowRight } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { GENDERS, OCCASIONS } from "@/lib/constants";
import type { Product, TryOnJob, UserPreferences } from "@/types";

interface WishlistEntry {
  id: string;
  product_id: string;
  product?: Product;
}

interface AccountDashboardClientProps {
  initialFullName: string;
  initialPreferences: UserPreferences | null;
  initialWishlist: WishlistEntry[];
  initialTryOnJobs: TryOnJob[];
}

const STYLE_OPTIONS = ["Casual", "Formal", "Streetwear", "Minimal", "Festive"] as const;
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL"] as const;

export function AccountDashboardClient({
  initialFullName,
  initialPreferences,
  initialWishlist,
  initialTryOnJobs,
}: AccountDashboardClientProps) {
  const [fullName, setFullName] = useState(initialFullName);
  const [gender, setGender] = useState<"Women" | "Men" | "Unisex" | "">(
    initialPreferences?.gender || ""
  );
  const [preferredSizes, setPreferredSizes] = useState<string[]>(
    initialPreferences?.preferred_sizes || []
  );
  const [preferredOccasions, setPreferredOccasions] = useState<string[]>(
    initialPreferences?.preferred_occasions || []
  );
  const [stylePreferences, setStylePreferences] = useState<string[]>(
    initialPreferences?.style_preferences || []
  );
  const [budgetMax, setBudgetMax] = useState<string>(
    initialPreferences?.budget_max ? String(initialPreferences.budget_max) : ""
  );

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [wishlist, setWishlist] = useState<WishlistEntry[]>(initialWishlist);
  const [tryOnJobs, setTryOnJobs] = useState<TryOnJob[]>(initialTryOnJobs);

  const toggleItem = (list: string[], value: string, setter: (v: string[]) => void) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);

    try {
      const parsedBudget = budgetMax ? parseInt(budgetMax, 10) : null;
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          gender: gender || null,
          preferredSizes,
          preferredOccasions,
          stylePreferences,
          budgetMax:
            parsedBudget && Number.isFinite(parsedBudget) && parsedBudget > 0
              ? parsedBudget
              : null,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Unable to save profile");
      }

      setSaveMsg("Profile and styling preferences saved.");
    } catch (err) {
      setSaveMsg(err instanceof Error ? err.message : "Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveWishlist = async (productId: string) => {
    setWishlist((prev) => prev.filter((w) => w.product_id !== productId));
    await fetch(`/api/wishlist?productId=${encodeURIComponent(productId)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  const handleDeleteTryOn = async (jobId: string) => {
    setTryOnJobs((prev) => prev.filter((j) => j.id !== jobId));
    await fetch(`/api/try-on/${encodeURIComponent(jobId)}`, {
      method: "DELETE",
    }).catch(() => {});
  };

  return (
    <div className="space-y-8">
      {/* Profile & Style Preferences Form */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#E8E4DD] rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-[#E8E4DD] pb-3">
          <div>
            <h2 className="text-sm font-medium text-[#141414]">Profile &amp; Style Preferences</h2>
            <p className="text-xs text-[#736D66] mt-0.5">
              Saved preferences personalize AI Stylist picks and recommendations.
            </p>
          </div>
          {saveMsg && (
            <span className="inline-flex items-center gap-1 text-xs text-[#444C3D] font-medium">
              <Check className="w-3.5 h-3.5" />
              {saveMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E8E4DD] rounded-lg bg-[#FAFAF8] text-[#141414] focus:outline-none focus:border-[#141414]"
            />
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1">
              Wardrobe Focus
            </label>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as "Women" | "Men" | "Unisex" | "")}
              className="w-full px-3 py-2 text-xs border border-[#E8E4DD] rounded-lg bg-[#FAFAF8] text-[#141414] focus:outline-none focus:border-[#141414]"
            >
              <option value="">Any</option>
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1">
              Max Budget (INR)
            </label>
            <input
              type="number"
              min={500}
              step={100}
              placeholder="e.g. 5000"
              value={budgetMax}
              onChange={(e) => setBudgetMax(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-[#E8E4DD] rounded-lg bg-[#FAFAF8] text-[#141414] focus:outline-none focus:border-[#141414]"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div>
            <span className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1.5">
              Preferred Sizes
            </span>
            <div className="flex flex-wrap gap-2">
              {SIZE_OPTIONS.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleItem(preferredSizes, sz, setPreferredSizes)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    preferredSizes.includes(sz)
                      ? "bg-[#141414] text-white border-[#141414]"
                      : "bg-[#FAFAF8] text-[#141414] border-[#E8E4DD]"
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1.5">
              Favorite Occasions
            </span>
            <div className="flex flex-wrap gap-2">
              {OCCASIONS.map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => toggleItem(preferredOccasions, occ, setPreferredOccasions)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    preferredOccasions.includes(occ)
                      ? "bg-[#141414] text-white border-[#141414]"
                      : "bg-[#FAFAF8] text-[#141414] border-[#E8E4DD]"
                  }`}
                >
                  {occ}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block text-[11px] uppercase tracking-wider text-[#736D66] font-medium mb-1.5">
              Style Aesthetics
            </span>
            <div className="flex flex-wrap gap-2">
              {STYLE_OPTIONS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => toggleItem(stylePreferences, st, setStylePreferences)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    stylePreferences.includes(st)
                      ? "bg-[#444C3D] text-white border-[#444C3D]"
                      : "bg-[#FAFAF8] text-[#141414] border-[#E8E4DD]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#141414] hover:bg-[#2A2A2A] disabled:opacity-50 text-white text-xs font-medium rounded-lg transition-colors"
          >
            {saving ? "Saving..." : "Save Preferences"}
          </button>
        </div>
      </form>

      {/* Saved Wishlist */}
      <div
        id="wishlist"
        className="bg-white border border-[#E8E4DD] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#141414]" />
            <h2 className="text-sm font-medium text-[#141414]">
              Saved Wishlist ({wishlist.length})
            </h2>
          </div>
          <Link
            href="/search"
            className="text-xs text-[#736D66] hover:text-[#141414] inline-flex items-center gap-1"
          >
            Browse catalog <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {wishlist.length === 0 ? (
          <p className="text-xs text-[#736D66] py-4">
            No saved pieces yet. Tap the heart icon on any garment to save it here.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {wishlist.map((entry) => {
              const prod = entry.product;
              if (!prod) return null;
              const img = prod.thumbnail_url || prod.image_urls[0] || "";
              return (
                <div
                  key={entry.id}
                  className="flex items-center gap-3 p-3 rounded-xl border border-[#E8E4DD] bg-[#FAFAF8]"
                >
                  <Link
                    href={`/product/${prod.slug || prod.id}`}
                    className="relative w-14 h-18 rounded-lg overflow-hidden bg-white flex-shrink-0"
                  >
                    {img && <Image src={img} alt={prod.title} fill className="object-cover" />}
                  </Link>
                  <div className="flex-1 min-w-0">
                    <Link
                      href={`/product/${prod.slug || prod.id}`}
                      className="text-xs font-medium text-[#141414] line-clamp-1 hover:underline"
                    >
                      {prod.title}
                    </Link>
                    <p className="text-[11px] text-[#736D66]">{prod.brand}</p>
                    <p className="text-xs font-semibold text-[#141414] font-mono mt-0.5">
                      {formatPrice(prod.price)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveWishlist(entry.product_id)}
                    aria-label={`Remove ${prod.title} from wishlist`}
                    className="p-1.5 text-[#736D66] hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Virtual Try-On History */}
      <div className="bg-white border border-[#E8E4DD] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#141414]" />
            <h2 className="text-sm font-medium text-[#141414]">
              Virtual Try-On History ({tryOnJobs.length})
            </h2>
          </div>
          <Link
            href="/try-on"
            className="text-xs text-[#736D66] hover:text-[#141414] inline-flex items-center gap-1"
          >
            New Try-On <Sparkles className="w-3 h-3" />
          </Link>
        </div>

        {tryOnJobs.length === 0 ? (
          <p className="text-xs text-[#736D66] py-4">
            You have not generated any Virtual Try-On previews yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {tryOnJobs.map((job) => (
              <div
                key={job.id}
                className="p-3 rounded-xl border border-[#E8E4DD] bg-[#FAFAF8] flex flex-col gap-2"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span className="uppercase tracking-wider font-medium text-[#444C3D]">
                    {job.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteTryOn(job.id)}
                    aria-label="Delete try-on job"
                    className="text-[#736D66] hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {job.result_image_url ? (
                  <div className="relative aspect-[3/4] w-full rounded-lg overflow-hidden bg-white">
                    <Image
                      src={job.result_image_url}
                      alt="Generated try-on result"
                      fill
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <p className="text-xs text-[#736D66] py-6 text-center">
                    {job.error_message || "Processing in queue"}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

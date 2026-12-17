"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Sparkles, Upload } from "lucide-react";
import { CATEGORIES, OCCASIONS, GENDERS } from "@/lib/constants";

export default function NewProductPage() {
  const router = useRouter();
  const [isGeneratingTags, setIsGeneratingTags] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [imagePublicId, setImagePublicId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    brand: "StitchFits Atelier",
    gender: "Women" as "Women" | "Men" | "Unisex",
    category: "Shirts",
    subcategory: "Linen",
    occasion: "Casual",
    colors: "Beige, Sand",
    sizes: "XS, S, M, L, XL",
    tags: "",
    priceInRupees: "",
    mrpInRupees: "",
    stock: "25",
    isAffiliate: true,
    affiliateLink: "",
    imageUrl: "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
  });

  const handleGenerateTags = async () => {
    if (!formData.title) {
      setErrorMsg("Please enter a title before generating AI tags.");
      return;
    }

    setErrorMsg(null);
    setIsGeneratingTags(true);
    try {
      const res = await fetch("/api/admin/tags", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          category: formData.category,
          description: formData.description,
        }),
      });
      const data = await res.json();
      if (data.tags) {
        setFormData((prev) => ({ ...prev, tags: data.tags.join(", ") }));
      }
    } catch {
      setErrorMsg("AI Tag generation unavailable. You can enter tags manually.");
    } finally {
      setIsGeneratingTags(false);
    }
  };

  const handleCloudinaryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingImage(true);
    setErrorMsg(null);

    try {
      const sigRes = await fetch("/api/media/signature", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          folder: "stitchfits/products",
          mimeType: file.type,
          fileSizeBytes: file.size,
        }),
      });

      const sig = await sigRes.json();
      if (!sigRes.ok) {
        throw new Error(sig.error || "Unable to authorize image upload");
      }

      const uploadForm = new FormData();
      uploadForm.append("file", file);
      uploadForm.append("api_key", sig.apiKey);
      uploadForm.append("timestamp", String(sig.timestamp));
      uploadForm.append("signature", sig.signature);
      uploadForm.append("folder", sig.folder);
      uploadForm.append("public_id", sig.publicId);
      uploadForm.append("type", sig.deliveryType);

      const uploadRes = await fetch(sig.uploadUrl, {
        method: "POST",
        body: uploadForm,
      });

      const uploaded = await uploadRes.json();
      if (!uploadRes.ok || !uploaded.secure_url) {
        throw new Error(uploaded.error?.message || "Cloudinary upload failed");
      }

      setFormData((prev) => ({ ...prev, imageUrl: uploaded.secure_url }));
      setImagePublicId(uploaded.public_id || null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Image upload failed");
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);

    try {
      const priceInRupees = parseInt(formData.priceInRupees, 10);
      const mrpInRupees = formData.mrpInRupees ? parseInt(formData.mrpInRupees, 10) : null;
      const stock = parseInt(formData.stock, 10) || 0;

      const splitCsv = (val: string) =>
        val
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          brand: formData.brand,
          gender: formData.gender,
          category: formData.category,
          subcategory: formData.subcategory,
          occasion: formData.occasion,
          colors: splitCsv(formData.colors),
          sizes: splitCsv(formData.sizes),
          tags: splitCsv(formData.tags),
          priceInRupees,
          mrpInRupees,
          stock,
          isAffiliate: formData.isAffiliate,
          affiliateLink: formData.affiliateLink || null,
          imageUrl: formData.imageUrl,
          imagePublicId,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save product");
      }

      router.push("/admin/products");
      router.refresh();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save product");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/admin/products"
        className="inline-flex items-center gap-1.5 text-xs text-[#736D66] hover:text-[#141414] transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Products
      </Link>

      <div>
        <h1 className="text-2xl font-medium text-[#141414] tracking-tight">
          Create New Silhouette
        </h1>
        <p className="text-xs text-[#736D66] mt-1">
          Persist new products to Supabase, upload imagery to Cloudinary, and generate Groq taxonomy tags.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
          {errorMsg}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E8E4DD] rounded-xl p-6 sm:p-8 space-y-6"
      >
        {/* Title & Brand */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="e.g. Oversized Linen Shirt"
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Brand
            </label>
            <input
              type="text"
              required
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>
        </div>

        {/* Category, Gender & Occasion */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Category
            </label>
            <select
              value={formData.category}
              onChange={(e) => setFormData({ ...formData, category: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] bg-white focus:outline-none focus:border-[#444C3D]"
            >
              {CATEGORIES.filter((c) => c !== "All").map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Gender
            </label>
            <select
              value={formData.gender}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  gender: e.target.value as "Women" | "Men" | "Unisex",
                })
              }
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] bg-white focus:outline-none focus:border-[#444C3D]"
            >
              {GENDERS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Occasion
            </label>
            <select
              value={formData.occasion}
              onChange={(e) => setFormData({ ...formData, occasion: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] bg-white focus:outline-none focus:border-[#444C3D]"
            >
              {OCCASIONS.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Pricing & Stock */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Selling Price (INR) *
            </label>
            <input
              type="number"
              required
              min={1}
              value={formData.priceInRupees}
              onChange={(e) => setFormData({ ...formData, priceInRupees: e.target.value })}
              placeholder="e.g. 2490"
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              MRP (INR)
            </label>
            <input
              type="number"
              min={1}
              value={formData.mrpInRupees}
              onChange={(e) => setFormData({ ...formData, mrpInRupees: e.target.value })}
              placeholder="e.g. 3290"
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Available Stock *
            </label>
            <input
              type="number"
              required
              min={0}
              value={formData.stock}
              onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>
        </div>

        {/* Sizes & Colors */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Available Sizes (comma separated)
            </label>
            <input
              type="text"
              value={formData.sizes}
              onChange={(e) => setFormData({ ...formData, sizes: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
              Colors (comma separated)
            </label>
            <input
              type="text"
              value={formData.colors}
              onChange={(e) => setFormData({ ...formData, colors: e.target.value })}
              className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
            />
          </div>
        </div>

        {/* Product Image Upload (Cloudinary) + URL */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider">
              Product Image (Cloudinary or HTTPS URL) *
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#444C3D] hover:text-[#141414] font-medium cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              {isUploadingImage ? "Uploading..." : "Upload to Cloudinary"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleCloudinaryUpload}
                className="hidden"
              />
            </label>
          </div>
          <input
            type="url"
            required
            value={formData.imageUrl}
            onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
            className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
          />
        </div>

        {/* Affiliate Link */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
            Partner Affiliate URL (Ajio / Myntra / Amazon / Flipkart)
          </label>
          <input
            type="url"
            value={formData.affiliateLink}
            onChange={(e) => setFormData({ ...formData, affiliateLink: e.target.value })}
            placeholder="https://www.ajio.com/..."
            className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
          />
        </div>

        {/* AI Tag Generation Field */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider">
              Taxonomy &amp; Search Tags
            </label>
            <button
              type="button"
              onClick={handleGenerateTags}
              disabled={isGeneratingTags}
              className="inline-flex items-center gap-1.5 text-xs text-[#444C3D] hover:text-[#141414] font-medium"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {isGeneratingTags ? "Generating..." : "AI Generate Tags"}
            </button>
          </div>
          <input
            type="text"
            value={formData.tags}
            onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
            placeholder="e.g. linen, relaxed, minimal, summer"
            className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
          />
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider mb-1">
            Description
          </label>
          <textarea
            rows={3}
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            placeholder="Describe fabric weight, cut, and fit..."
            className="w-full px-3 py-2 border border-[#E8E4DD] rounded-md text-xs text-[#141414] focus:outline-none focus:border-[#444C3D]"
          />
        </div>

        {/* Submit */}
        <div className="pt-4 flex justify-end">
          <button
            type="submit"
            disabled={isSaving || isUploadingImage}
            className="px-6 py-2.5 bg-[#141414] hover:bg-[#2A2A2A] disabled:opacity-50 text-white text-xs font-medium rounded-md transition-colors"
          >
            {isSaving ? "Saving..." : "Save Silhouette"}
          </button>
        </div>
      </form>
    </div>
  );
}

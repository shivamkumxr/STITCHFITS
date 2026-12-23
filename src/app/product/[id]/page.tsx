"use client";

import { use, useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Camera, ShieldCheck } from "lucide-react";
import { formatPrice } from "@/lib/utils";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import { PlatformBuyButtons } from "@/components/product/PlatformBuyButtons";
import { ProductCard } from "@/components/product/ProductCard";
import { SizeGuideModal } from "@/components/product/SizeGuideModal";
import { OfferStrip } from "@/components/product/OfferStrip";
import { PincodeEstimator } from "@/components/product/PincodeEstimator";
import { ProductAccordion } from "@/components/product/ProductAccordion";
import { StylistPillBar } from "@/components/product/StylistPillBar";
import {
  recordProductView,
  recordProductSelection,
} from "@/lib/tracking-client";
import type { Product } from "@/types";

interface ProductPageProps {
  params: Promise<{ id: string }>;
}

export default function ProductDetailPage({ params }: ProductPageProps) {
  const resolvedParams = use(params);
  const productId = resolvedParams.id;

  const [product, setProduct] = useState<Product | null>(null);
  const [similarProducts, setSimilarProducts] = useState<Product[]>([]);
  const [selectedSize, setSelectedSize] = useState<string>("");
  const [selectedImage, setSelectedImage] = useState<string>("");
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      setLoading(true);

      // 1. Fetch from Supabase-backed product API (resolves UUID or slug)
      try {
        const res = await fetch(`/api/products/${encodeURIComponent(productId)}`);
        if (res.ok) {
          const data = await res.json();
          if (!active) return;
          if (data.product) {
            const loaded = data.product as Product;
            setProduct(loaded);
            setSimilarProducts(Array.isArray(data.similarProducts) ? data.similarProducts : []);
            setSelectedSize(loaded.sizes?.[0] || "M");
            setSelectedImage(loaded.thumbnail_url || loaded.image_urls?.[0] || "");
            recordProductView(loaded);
            fetch("/api/events", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ productId: loaded.id, eventType: "view" }),
            }).catch(() => { });
            setLoading(false);
            return;
          }
        }
      } catch (err) {
        console.warn("Product API lookup error:", err);
      }

      // 2. Local sample fallback
      const found = ALL_SAMPLE_PRODUCTS.find((p) => p.id === productId);
      if (found) {
        if (!active) return;
        setProduct(found);
        setSelectedSize(found.sizes[0] || "M");
        setSelectedImage(found.thumbnail_url || found.image_urls[0] || "");
        recordProductView(found);
        setLoading(false);
        return;
      }

      if (!active) return;
      setLoading(false);
      setIsMissing(true);
    }

    loadProduct();

    return () => {
      active = false;
    };
  }, [productId]);

  if (isMissing) {
    notFound();
  }

  if (loading || !product) {
    return (
      <div className="site-container py-20 text-center">
        <p className="text-sm text-[#736D66]">Loading silhouette details...</p>
      </div>
    );
  }

  const handleSizeSelect = (size: string) => {
    setSelectedSize(size);
    recordProductSelection(product);
  };

  const discount =
    product.mrp && product.mrp > product.price
      ? Math.round(((product.mrp - product.price) / product.mrp) * 100)
      : null;

  return (
    <>
      <div className="site-container py-6 sm:py-10">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#736D66] mb-6">
          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 hover:text-[#141414] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Catalog
          </Link>
          <span>/</span>
          <span className="text-[#8C867E]">{product.category}</span>
          <span>/</span>
          <span className="text-[#141414] font-medium truncate max-w-[240px]">
            {product.title}
          </span>
        </div>

        {/* Main product grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">

          {/* ── LEFT: Vertical image gallery (6 cols) ── */}
          <div className="lg:col-span-6 flex flex-col-reverse sm:flex-row gap-4 items-center sm:items-start justify-center lg:sticky lg:top-24">
            {/* Thumbnails */}
            {product.image_urls.length > 1 && (
              <div className="flex sm:flex-col gap-2.5 overflow-x-auto sm:overflow-visible w-full sm:w-auto">
                {product.image_urls.map((url, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(url)}
                    className={`relative w-16 h-20 rounded-xl overflow-hidden bg-[#F4F2EE] flex-shrink-0 border transition-colors ${selectedImage === url
                      ? "border-[#141414] ring-1 ring-[#141414] shadow-sm"
                      : "border-[#E8E4DD] opacity-80 hover:opacity-100 hover:border-[#A09B96]"
                      }`}
                    aria-label={`View image ${idx + 1}`}
                  >
                    <Image src={url} alt="" fill sizes="64px" className="object-contain p-0.5" />
                  </button>
                ))}
              </div>
            )}

            {/* Main hero image */}
            <div className="relative w-full max-w-[460px] aspect-[3/4] rounded-2xl overflow-hidden bg-[#FAFAF8] border border-[#E8E4DD] shadow-sm">
              <Image
                src={selectedImage || product.thumbnail_url || ""}
                alt={product.title}
                fill
                priority
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 460px"
                className="object-contain object-center"
              />
              {discount !== null && (
                <span className="absolute top-3 left-3 bg-[#141414] text-white text-[10px] font-semibold px-2 py-0.5 rounded-full">
                  {discount}% off
                </span>
              )}
            </div>
          </div>

          {/* ── RIGHT: Product details — sticky panel ── */}
          <div className="lg:col-span-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto flex flex-col gap-6 max-w-xl pb-4">

            {/* Brand + Authenticity badge */}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] uppercase tracking-[0.25em] text-[#736D66] font-semibold">
                {product.brand}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#444C3D] bg-[#F4F2EE] px-2.5 py-0.5 rounded-full border border-[#E8E4DD]">
                <ShieldCheck className="w-3 h-3 text-[#5A6350]" />
                100% Authentic Partner Brand
              </span>
            </div>

            {/* Product title */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-normal text-[#141414] tracking-tight -mt-2">
              {product.title}
            </h1>

            {/* Pricing */}
            <div className="p-4 rounded-xl bg-[#FAFAF8] border border-[#E8E4DD]">
              <div className="flex items-baseline gap-3">
                <span className="text-2xl sm:text-3xl font-semibold text-[#141414] font-mono">
                  {formatPrice(product.price)}
                </span>
                {product.mrp && product.mrp > product.price && (
                  <span className="text-sm text-[#8C867E] line-through font-mono">
                    {formatPrice(product.mrp)}
                  </span>
                )}
                {discount !== null && (
                  <span className="text-sm font-medium text-[#444C3D]">{discount}% off</span>
                )}
              </div>
              <p className="text-[10px] text-[#A09B96] mt-1">
                Inclusive of all taxes · MRP shown on label
              </p>
            </div>

            {/* Offer strip */}
            <OfferStrip />

            {/* Size selector */}
            {product.sizes.length > 0 && (
              <div>
                <div className="flex items-center justify-between text-xs mb-3">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#141414]">Select Size</span>
                    {selectedSize && (
                      <span className="text-[#736D66]">
                        (Selected: <strong className="text-[#141414]">{selectedSize}</strong>)
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSizeGuideOpen(true)}
                    className="text-[11px] text-[#736D66] underline underline-offset-2 hover:text-[#141414] transition-colors"
                  >
                    Size Guide
                  </button>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handleSizeSelect(size)}
                      className={`min-w-[48px] h-11 px-4 rounded-xl text-xs font-medium transition-colors ${selectedSize === size
                        ? "bg-[#141414] text-white shadow-sm"
                        : "bg-white border border-[#E8E4DD] text-[#141414] hover:border-[#141414]"
                        }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Buy & AI Virtual Try-On Actions */}
            <div className="space-y-2.5">
              {product.availablePlatforms && product.availablePlatforms.length > 0 ? (
                <PlatformBuyButtons platforms={product.availablePlatforms} product={product} />
              ) : product.is_affiliate && product.affiliate_link ? (
                <a
                  href={product.affiliate_link}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium rounded-xl transition-colors shadow-sm"
                >
                  Buy on Partner Store
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full flex items-center justify-center gap-2 py-3.5 px-6 bg-[#F5F2EB] text-[#A09B96] text-xs font-medium rounded-xl border border-[#E8E4DD] cursor-not-allowed"
                >
                  Currently Unavailable on Partner Stores
                </button>
              )}

              <Link
                href={`/try-on?productId=${encodeURIComponent(product.slug || product.id)}`}
                prefetch={false}
                className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-white hover:bg-[#FAFAF8] border border-[#141414] text-[#141414] text-xs font-medium rounded-xl transition-colors"
              >
                <Camera className="w-4 h-4" />
                <span>AI Virtual Try-On</span>
                <span className="text-[10px] text-[#736D66] font-normal">
                  · FASHN VTON v1.5
                </span>
              </Link>
            </div>

            {/* Trust strip */}
            <div className="grid grid-cols-3 divide-x divide-[#E8E4DD] py-4 rounded-xl bg-[#FAFAF8] border border-[#E8E4DD] text-center">
              {[
                { icon: "🚚", label: "Free Delivery", sub: "3–5 business days" },
                { icon: "🔄", label: "7-Day Returns", sub: "Hassle-free exchange" },
                { icon: "✅", label: "100% Genuine", sub: "Direct brand stock" },
              ].map(({ icon, label, sub }) => (
                <div key={label} className="flex flex-col items-center justify-center gap-1.5 px-2">
                  <span className="text-base leading-none" aria-hidden="true">{icon}</span>
                  <span className="text-[11px] font-semibold text-[#141414] leading-tight">{label}</span>
                  <span className="text-[10px] text-[#A07B3A] leading-tight">{sub}</span>
                </div>
              ))}
            </div>

            {/* Pincode estimator */}
            <PincodeEstimator />

            {/* AI Stylist pill bar */}
            <StylistPillBar productId={product.id} productTitle={product.title} />

            {/* Accordion: Description, Returns, Care */}
            <ProductAccordion description={product.description || product.title} />

            {/* Specifications */}
            <div className="grid grid-cols-2 gap-y-2 gap-x-4 pt-2 text-xs">
              {[
                { label: "Category", value: product.category },
                product.subcategory ? { label: "Style", value: product.subcategory } : null,
                product.colors && product.colors.length > 0
                  ? { label: "Color", value: product.colors.join(", ") }
                  : null,
                product.gender ? { label: "Gender", value: product.gender } : null,
              ]
                .filter(Boolean)
                .map((spec) => (
                  <div
                    key={spec!.label}
                    className="flex justify-between py-1 border-b border-[#F4F2EE]"
                  >
                    <span className="text-[#8C867E]">{spec!.label}</span>
                    <span className="font-medium text-[#141414]">{spec!.value}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Similar Silhouettes */}
      {similarProducts.length > 0 && (
        <section className="site-container py-12 border-t border-[#E8E4DD]">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg sm:text-xl font-medium tracking-tight text-[#141414]">
              Similar Silhouettes
            </h2>
            <Link
              href={`/search?category=${encodeURIComponent(product.category || "All")}`}
              className="text-xs text-[#736D66] hover:text-[#141414] transition-colors"
            >
              View more
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
            {similarProducts.map((sim) => (
              <ProductCard key={sim.id} product={sim} />
            ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal — rendered outside the sticky panel to avoid clipping */}
      <SizeGuideModal isOpen={sizeGuideOpen} onClose={() => setSizeGuideOpen(false)} />
    </>
  );
}

"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import { VirtualTryOnPanel } from "@/components/try-on/VirtualTryOnPanel";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";
import type { Product } from "@/types";

function TryOnContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const productIdParam = searchParams.get("productId");

  const [looks, setLooks] = useState<CuratedLook[]>(ALL_CURATED_LOOKS);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(
    ALL_SAMPLE_PRODUCTS.filter((p) => !["Footwear", "Accessories"].includes(p.category || "")).slice(0, 14)
  );
  const [selectedLook, setSelectedLook] = useState<CuratedLook | undefined>(ALL_CURATED_LOOKS[0]);
  const [selectedProduct, setSelectedProduct] = useState<Product>(
    ALL_CURATED_LOOKS[0].items[0].product
  );
  const [showPicker, setShowPicker] = useState(false);

  useEffect(() => {
    fetch("/api/looks")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.looks) && data.looks.length > 0) {
          setLooks(data.looks);
          if (!productIdParam) {
            setSelectedLook(data.looks[0]);
            setSelectedProduct(data.looks[0].items[0].product);
          }
        }
      })
      .catch(() => {});

    fetch("/api/search?limit=16")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.products) && data.products.length > 0) {
          const clothingOnly = (data.products as Product[]).filter(
            (p) => !["Footwear", "Accessories"].includes(p.category || "")
          );
          if (clothingOnly.length > 0) setCatalogProducts(clothingOnly);
        }
      })
      .catch(() => {});
  }, [productIdParam]);

  useEffect(() => {
    if (!productIdParam) return;

    fetch(`/api/products/${encodeURIComponent(productIdParam)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.product) {
          setSelectedLook(undefined);
          setSelectedProduct(data.product as Product);
        }
      })
      .catch(() => {});
  }, [productIdParam]);

  const handleSelectCatalogProduct = (prod: Product) => {
    setSelectedLook(undefined);
    setSelectedProduct(prod);
    setShowPicker(false);
    router.replace(`/try-on?productId=${encodeURIComponent(prod.slug || prod.id)}`, {
      scroll: false,
    });
  };

  return (
    <div className="site-container py-10 sm:py-16">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-normal text-[#141414] tracking-tight">
          AI Virtual Try-On
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-[#736D66] leading-relaxed">
          Upload a clear photo and preview any garment from the STITCHFITS catalogue generated live with FASHN VTON v1.5.
        </p>
      </div>

      {/* Catalogue Garment Quick Selector */}
      <div className="mt-8">
        <div className="flex items-center justify-between mb-3">
          <label className="block text-xs font-medium text-[#736D66] uppercase tracking-wider">
            {productIdParam
              ? `Selected Garment: ${selectedProduct.title}`
              : `Select Curated Look (${selectedLook?.title || selectedProduct.title})`}
          </label>
          <button
            type="button"
            onClick={() => setShowPicker((p) => !p)}
            className="text-xs font-medium text-[#141414] underline underline-offset-2 hover:text-[#736D66]"
          >
            {showPicker ? "Browse Curated Looks" : "Browse Individual Catalogue Garments"}
          </button>
        </div>

        {showPicker ? (
          <div className="flex gap-4 overflow-x-auto pb-3 no-scrollbar">
            {catalogProducts.map((prod) => {
              const isSelected = prod.id === selectedProduct.id;
              const imgUrl = prod.thumbnail_url || prod.image_urls[0] || "";
              return (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => handleSelectCatalogProduct(prod)}
                  className={`group flex flex-col items-start text-left flex-shrink-0 transition-opacity ${
                    isSelected ? "opacity-100" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <div
                    className={`relative w-24 h-32 rounded-xl overflow-hidden border-2 transition-colors bg-[#F4F2EE] ${
                      isSelected
                        ? "border-[#141414] shadow-sm ring-1 ring-[#141414]"
                        : "border-[#E8E4DD]"
                    }`}
                  >
                    {imgUrl && (
                      <Image
                        src={imgUrl}
                        alt={prod.title}
                        fill
                        sizes="96px"
                        className="object-contain object-center p-0.5"
                      />
                    )}
                  </div>
                  <span className="mt-2 text-xs font-medium text-[#141414] line-clamp-1 max-w-[96px]">
                    {prod.title}
                  </span>
                  <span className="text-[10px] text-[#736D66] line-clamp-1 max-w-[96px]">
                    {prod.category}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-3 no-scrollbar">
            {looks.map((look) => {
              const isSelected = look.id === selectedLook?.id && !productIdParam;
              return (
                <button
                  key={look.id}
                  type="button"
                  onClick={() => {
                    setSelectedLook(look);
                    setSelectedProduct(look.items[0].product);
                    router.replace("/try-on", { scroll: false });
                  }}
                  className={`group flex flex-col items-start text-left flex-shrink-0 transition-opacity ${
                    isSelected ? "opacity-100" : "opacity-75 hover:opacity-100"
                  }`}
                >
                  <div
                    className={`relative w-24 h-32 rounded-xl overflow-hidden border-2 transition-colors bg-[#F4F2EE] ${
                      isSelected
                        ? "border-[#141414] shadow-sm ring-1 ring-[#141414]"
                        : "border-[#E8E4DD]"
                    }`}
                  >
                    <Image
                      src={look.modelImage}
                      alt={look.modelAlt}
                      fill
                      sizes="96px"
                      className="object-cover object-top"
                    />
                  </div>
                  <span className="mt-2 text-xs font-medium text-[#141414] line-clamp-1 max-w-[96px]">
                    {look.title}
                  </span>
                  <span className="text-[10px] text-[#736D66] line-clamp-1 max-w-[96px]">
                    {look.tag.split("·")[1]?.trim() || look.tag}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Virtual Try-On Workbench */}
      <div className="mt-8 max-w-4xl">
        <VirtualTryOnPanel
          look={productIdParam ? undefined : selectedLook}
          product={selectedProduct}
          onTryAnotherProduct={() => setShowPicker(true)}
        />
      </div>
    </div>
  );
}

export default function TryOnPage() {
  return (
    <Suspense
      fallback={
        <div className="site-container py-16 text-center text-xs text-[#736D66]">
          Loading AI Virtual Try-On Studio...
        </div>
      }
    >
      <TryOnContent />
    </Suspense>
  );
}

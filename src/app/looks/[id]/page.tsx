"use client";

import { use, useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, notFound } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ExternalLink } from "lucide-react";
import { formatPrice, getSafeExternalUrl } from "@/lib/utils";
import { ALL_CURATED_LOOKS, type CuratedLook } from "@/lib/data/looks-data";
import { LookBuyModal } from "@/components/looks/LookBuyModal";
import {
  getPersonalizedLooks,
  type PersonalizedLookItem,
  recordProductSelection,
  recordAffiliateClick,
  recordTimeSpent,
} from "@/lib/user-tracker";
import { VirtualTryOnPanel } from "@/components/try-on/VirtualTryOnPanel";

interface LookDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function LookDetailPage({ params }: LookDetailPageProps) {
  const resolvedParams = use(params);
  return (
    <Suspense
      fallback={
        <div className="site-container py-20 text-center">
          <p className="text-sm text-[#736D66]">Loading look details...</p>
        </div>
      }
    >
      <LookDetailContent lookId={resolvedParams.id} />
    </Suspense>
  );
}

function LookDetailContent({ lookId }: { lookId: string }) {
  const searchParams = useSearchParams();
  const shouldTryOn = searchParams.get("try") === "true";

  const [look, setLook] = useState<CuratedLook | null>(null);
  const [showTryOn, setShowTryOn] = useState(shouldTryOn);
  const [prevShouldTryOn, setPrevShouldTryOn] = useState(shouldTryOn);
  if (shouldTryOn !== prevShouldTryOn) {
    setPrevShouldTryOn(shouldTryOn);
    if (shouldTryOn) {
      setShowTryOn(true);
    }
  }
  const [relatedLooks, setRelatedLooks] = useState<PersonalizedLookItem[]>([]);
  const [activeBuyLook, setActiveBuyLook] = useState<CuratedLook | null>(null);
  const tryOnSectionRef = useRef<HTMLDivElement>(null);

  const [isMissing, setIsMissing] = useState(false);

  useEffect(() => {
    let active = true;
    const applyFoundLook = (found: CuratedLook, sourceLooks: CuratedLook[]) => {
      if (!active) return;
      setLook(found);
      for (const item of found.items) {
        recordTimeSpent(item.product.category || "apparel", found.tags, 5);
      }
      setRelatedLooks(getPersonalizedLooks(lookId, sourceLooks));
    };

    const localFound = ALL_CURATED_LOOKS.find((l) => l.id === lookId);
    if (localFound) {
      applyFoundLook(localFound, ALL_CURATED_LOOKS);
    }

    fetch("/api/looks")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        const dbLooks: CuratedLook[] =
          Array.isArray(data?.looks) && data.looks.length > 0
            ? data.looks
            : ALL_CURATED_LOOKS;
        const dbFound = dbLooks.find((l) => l.id === lookId);
        if (dbFound) {
          applyFoundLook(dbFound, dbLooks);
        } else if (!localFound) {
          setIsMissing(true);
        }
      })
      .catch(() => {
        if (active && !localFound) {
          setIsMissing(true);
        }
      });

    return () => {
      active = false;
    };
  }, [lookId]);

  useEffect(() => {
    if (shouldTryOn) {
      const t = setTimeout(() => {
        tryOnSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 250);
      return () => clearTimeout(t);
    }
  }, [shouldTryOn]);

  if (isMissing) {
    notFound();
  }

  if (!look) {
    return (
      <div className="site-container py-20 text-center">
        <p className="text-sm text-[#736D66]">Loading look details...</p>
      </div>
    );
  }

  const totalPaise = look.items.reduce((acc, item) => acc + item.product.price, 0);

  const handleOpenAllPieces = () => {
    look.items.forEach((item) => {
      recordProductSelection(item.product);
      const primaryPlatform = item.product.availablePlatforms?.[0];
      const url = primaryPlatform?.affiliateUrl || item.product.affiliate_link;
      const platformName = primaryPlatform?.platform || "partner";
      const safeUrl = getSafeExternalUrl(url);
      if (safeUrl) {
        recordAffiliateClick(item.product.id, platformName, safeUrl);
        window.open(safeUrl, "_blank", "noopener,noreferrer,sponsored");
      }
    });
  };

  const handleBuyRelatedLook = (e: React.MouseEvent, relLook: CuratedLook) => {
    e.preventDefault();
    e.stopPropagation();

    if (relLook.items.length === 1) {
      const singleItem = relLook.items[0];
      const platforms = singleItem.product.availablePlatforms || [];
      if (platforms.length === 1) {
        recordProductSelection(singleItem.product);
        recordAffiliateClick(singleItem.product.id, platforms[0].platform, platforms[0].affiliateUrl);
        window.open(platforms[0].affiliateUrl, "_blank", "noopener,noreferrer,sponsored");
        return;
      }
    }

    setActiveBuyLook(relLook);
  };

  const handleScrollToPieces = () => {
    const el = document.getElementById("coordinated-pieces");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <div className="site-container py-8 sm:py-12">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 text-xs text-[#736D66] mb-6">
        <Link href="/" className="hover:text-[#141414] transition-colors">
          Home
        </Link>
        <span>/</span>
        <Link href="/looks" className="hover:text-[#141414] transition-colors">
          Curated Looks
        </Link>
        <span>/</span>
        <span className="text-[#141414] font-medium">{look.title}</span>
      </div>


      {/* Main Editorial Showcase Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start mb-20">
        {/* Left: Model Photograph & Gallery (6 cols) */}
        <div className="lg:col-span-6 lg:sticky lg:top-24">
          <div className="relative aspect-[3/4] max-h-[580px] w-full rounded-2xl overflow-hidden bg-[#F4F2EE] border border-[#E8E4DD] shadow-sm">
            <Image
              src={look.modelImage}
              alt={look.modelAlt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-[center_top]"
            />
          </div>

          {/* Quick Actions Row below image */}
          <div className="grid grid-cols-2 gap-3 mt-4">
            <button
              type="button"
              onClick={() => {
                setShowTryOn(true);
                setTimeout(() => {
                  tryOnSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
                }, 100);
              }}
              className="flex items-center justify-center py-3 px-4 bg-white hover:bg-[#FAFAF9] border border-[#141414] text-[#141414] text-xs font-medium rounded-xl transition-colors"
            >
              Try Now
            </button>
            <button
              type="button"
              onClick={handleScrollToPieces}
              className="flex items-center justify-center gap-1.5 py-3 px-4 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium rounded-xl transition-colors shadow-xs group/btn"
            >
              <span>Buy look</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#A09B96] group-hover/btn:text-white transition-colors" />
            </button>
          </div>
        </div>

        {/* Right: Look Description, Styling Deck & Coordinated Pieces (6 cols) */}
        <div className="lg:col-span-6 flex flex-col justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141414]">
              {look.title}
            </h1>

            <p className="mt-3 text-sm text-[#736D66] leading-relaxed">
              {look.description}
            </p>

            {/* Editorial Styling Notes */}
            <div className="mt-6 p-5 rounded-xl bg-[#FAFAF9] border border-[#E8E4DD]">
              <h2 className="text-xs font-medium uppercase tracking-wider text-[#141414] mb-2">
                Editorial Styling Notes
              </h2>
              <p className="text-xs text-[#736D66] leading-relaxed mb-4">
                {look.editorialNotes}
              </p>

              <div className="space-y-2 border-t border-[#E8E4DD] pt-3">
                <span className="text-[10px] uppercase tracking-wider text-[#141414] font-medium block">
                  How to style this silhouette
                </span>
                <ul className="space-y-1.5 text-xs text-[#736D66]">
                  {look.stylingTips.map((tip, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#C9A84C] font-semibold">•</span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Coordinated Pieces Stack */}
            <div id="coordinated-pieces" className="mt-8">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-medium text-[#141414] tracking-tight">
                  Coordinated Pieces ({look.items.length})
                </h2>
                <span className="text-xs text-[#736D66]">
                  Direct partner store links
                </span>
              </div>

              <div className="space-y-3">
                {look.items.map((item) => {
                  const primaryPlatform = item.product.availablePlatforms?.[0];
                  const affiliateUrl = primaryPlatform?.affiliateUrl || item.product.affiliate_link;

                  return (
                    <div
                      key={item.product.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white border border-[#E8E4DD] hover:border-[#D1CCC4] transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <Link
                          href={`/product/${item.product.id}`}
                          className="relative w-14 h-[72px] rounded-lg overflow-hidden bg-[#FAFAF9] border border-[#E8E4DD] flex-shrink-0"
                        >
                          <Image
                            src={item.product.thumbnail_url || item.product.image_urls[0]}
                            alt={item.label}
                            fill
                            sizes="56px"
                            className="object-contain p-1"
                          />
                        </Link>

                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] uppercase tracking-wider text-[#736D66] font-medium block">
                            {item.tag}
                          </span>
                          <Link
                            href={`/product/${item.product.id}`}
                            className="text-xs sm:text-sm font-medium text-[#141414] truncate block hover:text-[#736D66] transition-colors"
                          >
                            {item.label}
                          </Link>
                          <span className="text-xs text-[#141414] font-medium mt-0.5 block">
                            {formatPrice(item.product.price)}
                          </span>
                        </div>
                      </div>

                      {/* Direct Affiliate Buttons for this piece */}
                      <div className="flex items-center gap-1.5 flex-wrap self-end sm:self-auto">
                        {item.product.availablePlatforms && item.product.availablePlatforms.length > 0 ? (
                          item.product.availablePlatforms.map((plat) => {
                            const pName = plat.platform.charAt(0).toUpperCase() + plat.platform.slice(1);
                            return (
                              <a
                                key={plat.platform}
                                href={plat.affiliateUrl}
                                target="_blank"
                                rel="noopener noreferrer sponsored"
                                onClick={() => {
                                  recordProductSelection(item.product);
                                  recordAffiliateClick(item.product.id, plat.platform, plat.affiliateUrl);
                                }}
                                className="inline-flex items-center gap-1.5 py-2 px-2.5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-[11px] font-medium rounded-lg transition-colors shadow-xs group/pbtn"
                              >
                                <span>Buy on {pName}</span>
                                <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/pbtn:text-white transition-colors" />
                              </a>
                            );
                          })
                        ) : affiliateUrl ? (
                          <a
                            href={affiliateUrl}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            onClick={() => {
                              recordProductSelection(item.product);
                              recordAffiliateClick(item.product.id, "partner", affiliateUrl);
                            }}
                            className="inline-flex items-center gap-1.5 py-2 px-2.5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-[11px] font-medium rounded-lg transition-colors shadow-xs group/pbtn"
                          >
                            <span>Buy now</span>
                            <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/pbtn:text-white transition-colors" />
                          </a>
                        ) : (
                          <Link
                            href={`/product/${item.product.id}`}
                            className="inline-flex items-center gap-1.5 py-2 px-2.5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-[11px] font-medium rounded-lg transition-colors shadow-xs"
                          >
                            <span>View item</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Complete Look Purchase Card */}
            <div id="ensemble-purchase" className="mt-8 p-5 rounded-2xl bg-[#F4F2EE] border border-[#E8E4DD]">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-[#736D66] font-medium block">
                    Complete Ensemble
                  </span>
                  <span className="text-xs text-[#141414]">
                    All {look.items.length} coordinated pieces
                  </span>
                </div>
                <span className="text-base sm:text-lg font-semibold text-[#141414] tracking-tight">
                  {formatPrice(totalPaise)}
                </span>
              </div>

              <button
                type="button"
                onClick={handleOpenAllPieces}
                className="w-full flex items-center justify-center gap-2 py-3 px-6 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs sm:text-sm font-medium rounded-xl transition-colors shadow-sm group/btn"
              >
                <span>Buy Complete Look · Open All on Partner Stores</span>
                <ExternalLink className="w-4 h-4 text-[#A09B96] group-hover/btn:text-white transition-colors" />
              </button>
            </div>

            {/* Virtual Try-On Workbench Section */}
            <div
              ref={tryOnSectionRef}
              id="try-on-workbench"
              className="mt-8 pt-8 border-t border-[#E8E4DD]"
            >
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-medium text-[#141414] tracking-tight">
                  Try Now Studio
                </h2>
                <button
                  type="button"
                  onClick={() => setShowTryOn(!showTryOn)}
                  className="text-xs text-[#736D66] hover:text-[#141414] underline underline-offset-4 transition-colors"
                >
                  {showTryOn ? "Collapse Studio" : "Expand Studio"}
                </button>
              </div>

              {showTryOn && (
                <div className="p-4 sm:p-6 rounded-2xl bg-[#FAFAF9] border border-[#E8E4DD] shadow-xs">
                  <p className="text-xs text-[#736D66] mb-4">
                    Upload your photo to see how this piece ({look.items[0].label}) fits you before buying.
                  </p>
                  <VirtualTryOnPanel product={look.items[0].product} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION: Related Looks Matching User Taste & Choices */}
      {relatedLooks.length > 0 && (
        <div className="pt-16 border-t border-[#E8E4DD]">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="text-xl sm:text-2xl font-normal tracking-tight text-[#141414]">
                More outfits matching your style
              </h2>
              <p className="text-xs text-[#736D66] mt-1">
                Curated outfits based on what you browsed and loved.
              </p>
            </div>
            <Link
              href="/looks"
              className="text-xs text-[#736D66] hover:text-[#141414] flex items-center gap-1 transition-colors flex-shrink-0"
            >
              View all outfits <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedLooks.slice(0, 3).map(({ look: relLook }) => {
              const relTotalPaise = relLook.items.reduce(
                (acc, item) => acc + item.product.price,
                0
              );

              return (
                <div
                  key={relLook.id}
                  className="group bg-white border border-[#E8E4DD] rounded-2xl overflow-hidden shadow-xs hover:border-[#D1CCC4] transition-colors flex flex-col justify-between"
                >
                  <Link
                    href={`/looks/${relLook.id}`}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-[#F4F2EE] block"
                  >
                    <Image
                      src={relLook.modelImage}
                      alt={relLook.modelAlt}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="object-cover object-[center_top] group-hover:scale-[1.03] transition-transform duration-500"
                    />
                  </Link>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-baseline justify-between mb-1">
                        <span className="text-xs font-semibold text-[#141414]">
                          {formatPrice(relTotalPaise)}
                        </span>
                      </div>

                      <Link
                        href={`/looks/${relLook.id}`}
                        className="text-base font-medium text-[#141414] hover:text-[#736D66] transition-colors block"
                      >
                        {relLook.title}
                      </Link>

                      <p className="text-xs text-[#736D66] line-clamp-2 mt-1 mb-3 leading-relaxed">
                        {relLook.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-4 border-t border-[#E8E4DD] grid grid-cols-2 gap-2">
                      <Link
                        href={`/looks/${relLook.id}?try=true`}
                        className="flex items-center justify-center py-2 px-2 bg-white hover:bg-[#FAFAF9] border border-[#141414] text-[#141414] text-xs font-medium rounded-lg text-center transition-colors"
                      >
                        Try look
                      </Link>
                      <button
                        type="button"
                        onClick={(e) => handleBuyRelatedLook(e, relLook)}
                        className="flex items-center justify-center gap-1 py-2 px-2 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium rounded-lg text-center transition-colors shadow-xs group/btn"
                      >
                        <span>Buy now</span>
                        <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/btn:text-white transition-colors" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Look Purchase Modal */}
      <LookBuyModal
        look={activeBuyLook}
        isOpen={Boolean(activeBuyLook)}
        onClose={() => setActiveBuyLook(null)}
      />
    </div>
  );
}

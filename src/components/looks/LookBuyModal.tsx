"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { X, ExternalLink } from "lucide-react";
import { formatPrice, getSafeExternalUrl } from "@/lib/utils";
import { recordProductSelection, recordAffiliateClick } from "@/lib/user-tracker";
import type { CuratedLook } from "@/lib/data/looks-data";
import type { PlatformType } from "@/types";

interface LookBuyModalProps {
  look: CuratedLook | null;
  isOpen: boolean;
  onClose: () => void;
}

// Crisp brand SVGs for partner stores in the modal
function AjioMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="#1C2430" />
      <path
        d="M12 5.5L6.5 18H8.8L10 15H14L15.2 18H17.5L12 5.5ZM10.7 13.2L12 9.5L13.3 13.2H10.7Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function MyntraMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="#FFF5F7" stroke="#FFD8E2" strokeWidth="0.8" />
      <path
        d="M6 16.5V9.8C6 8.5 7.1 7.5 8.2 8.5L12 12.2L15.8 8.5C16.9 7.5 18 8.5 18 9.8V16.5"
        stroke="#FF3F6C"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M9.5 16.5V11.2C9.5 10.2 10.5 9.4 11.4 10.2L12 10.8L12.6 10.2C13.5 9.4 14.5 10.2 14.5 11.2V16.5"
        stroke="#FF905A"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function AmazonMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="#232F3E" />
      <text x="7" y="13" fill="#FFFFFF" fontFamily="sans-serif" fontWeight="bold" fontSize="9">
        a
      </text>
      <path
        d="M7 15.5C9.5 17.5 14.5 17.5 17 14"
        stroke="#FF9900"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path d="M16 13.2L17.2 14.2L15.8 15" fill="#FF9900" />
    </svg>
  );
}

function FlipkartMiniIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="w-3.5 h-3.5 flex-shrink-0" aria-hidden="true">
      <rect width="24" height="24" rx="5" fill="#2874F0" />
      <path d="M8 8.5H16L15.2 17H8.8L8 8.5Z" fill="#FFE500" />
      <path
        d="M10.5 8.5V6.8C10.5 5.8 11.3 5 12 5C12.7 5 13.5 5.8 13.5 6.8V8.5"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d="M11 11.5H13.5M11 13.5H12.8" stroke="#2874F0" strokeWidth="1" strokeLinecap="round" />
    </svg>
  );
}

const MINI_PLATFORM_CONFIG: Record<
  PlatformType,
  {
    name: string;
    icon: () => React.JSX.Element;
    badgeStyle: string;
    hoverBorder: string;
  }
> = {
  ajio: {
    name: "Ajio",
    icon: AjioMiniIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#20252D] text-white border border-[#2B3544]",
    hoverBorder: "hover:border-[#4B5563]",
  },
  myntra: {
    name: "Myntra",
    icon: MyntraMiniIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#1E1619] text-white border border-[#3E242B]",
    hoverBorder: "hover:border-[#FF3F6C]/40",
  },
  amazon: {
    name: "Amazon",
    icon: AmazonMiniIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#1D2128] text-white border border-[#35332A]",
    hoverBorder: "hover:border-[#FF9900]/40",
  },
  flipkart: {
    name: "Flipkart",
    icon: FlipkartMiniIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#141B26] text-white border border-[#233550]",
    hoverBorder: "hover:border-[#2874F0]/40",
  },
};

export function LookBuyModal({ look, isOpen, onClose }: LookBuyModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !look) return null;

  const totalPaise = look.items.reduce((sum, item) => sum + item.product.price, 0);

  const handleItemAffiliateClick = (
    item: (typeof look.items)[0],
    platform: string,
    affiliateUrl: string
  ) => {
    recordProductSelection(item.product);
    recordAffiliateClick(item.product.id, platform, affiliateUrl);
  };

  const handleOpenAllPieces = () => {
    look.items.forEach((item) => {
      recordProductSelection(item.product);
      const primaryPlatform = item.product.availablePlatforms?.[0];
      const url = primaryPlatform?.affiliateUrl || item.product.affiliate_link;
      const platformName = primaryPlatform?.platform || "partner";
      if (url) {
        recordAffiliateClick(item.product.id, platformName, url);
        window.open(url, "_blank", "noopener,noreferrer,sponsored");
      }
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        aria-hidden="true"
      />

      {/* Modal Dialog Container */}
      <div className="min-h-full flex items-center justify-center p-3 sm:p-4">
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="look-buy-modal-title"
          className="relative w-full max-w-lg bg-[#FAFAF8] rounded-2xl shadow-2xl border border-[#E8E4DD] overflow-hidden flex flex-col max-h-[88vh] text-[#141414] animate-in fade-in zoom-in-95 duration-200"
        >
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-[#E8E4DD] bg-white flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#736D66] font-medium block">
                {look.tag}
              </span>
              <h2
                id="look-buy-modal-title"
                className="text-base sm:text-lg font-semibold text-[#141414] tracking-tight truncate mt-0.5"
              >
                Buy Outfit · {look.title}
              </h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="text-xs sm:text-sm font-semibold text-[#141414] font-mono">
                  {formatPrice(totalPaise)}
                </span>
                <span className="text-[11px] text-[#736D66]">
                  ({look.items.length} {look.items.length === 1 ? "piece" : "pieces"})
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-[#736D66] hover:text-[#141414] hover:bg-[#F4F2EE] transition-colors flex-shrink-0"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Subtitle / Instructions */}
          <div className="px-4 sm:px-5 py-2.5 bg-[#F4F2EE] border-b border-[#E8E4DD] text-[11px] text-[#736D66]">
            {look.items.length === 1
              ? "Select your preferred partner store to buy this piece directly."
              : "This ensemble is coordinated across official partner stores. Buy each piece below or open all stores at once."}
          </div>

          {/* Coordinated Items List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 divide-y divide-[#E8E4DD]">
            {look.items.map((item, idx) => {
              const platforms = item.product.availablePlatforms || [];
              const hasPlatforms = platforms.length > 0;
              const fallbackUrl = item.product.affiliate_link;

              return (
                <div
                  key={item.product.id}
                  className={`flex flex-col gap-2.5 ${idx > 0 ? "pt-3.5" : ""}`}
                >
                  <div className="flex items-start gap-3">
                    <Link
                      href={`/product/${item.product.id}`}
                      onClick={onClose}
                      className="relative w-14 h-18 rounded-lg overflow-hidden bg-white border border-[#E8E4DD] flex-shrink-0"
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
                        onClick={onClose}
                        className="text-xs sm:text-sm font-medium text-[#141414] hover:text-[#736D66] transition-colors truncate block"
                      >
                        {item.label}
                      </Link>
                      <div className="flex items-center justify-between text-xs mt-0.5">
                        <span className="text-[#736D66] text-[11px] truncate">
                          {item.product.brand || "Partner Brand"}
                        </span>
                        <span className="font-semibold text-[#141414] font-mono">
                          {formatPrice(item.product.price)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Platform Buy Buttons for this piece */}
                  <div className="flex items-center gap-2 flex-wrap pl-0 sm:pl-17">
                    {hasPlatforms ? (
                      platforms.map(({ platform, affiliateUrl }) => {
                        const safeUrl = getSafeExternalUrl(affiliateUrl);
                        if (!safeUrl) return null;

                        const config = MINI_PLATFORM_CONFIG[platform] || {
                          name: platform.charAt(0).toUpperCase() + platform.slice(1),
                          icon: () => <ExternalLink className="w-3.5 h-3.5" />,
                          badgeStyle: "bg-[#141414] hover:bg-[#2A2A2A] text-white border border-[#2A2A2A]",
                          hoverBorder: "hover:border-[#D1CCC4]",
                        };
                        const IconComponent = config.icon;

                        return (
                          <a
                            key={platform}
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer sponsored"
                            onClick={() => handleItemAffiliateClick(item, platform, safeUrl)}
                            className={`inline-flex items-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium transition-colors shadow-xs group/pbtn ${config.badgeStyle} ${config.hoverBorder}`}
                          >
                            <IconComponent />
                            <span>Buy on {config.name}</span>
                            <ExternalLink className="w-3 h-3 text-[#A09B96] group-hover/pbtn:text-white transition-colors" />
                          </a>
                        );
                      })
                    ) : getSafeExternalUrl(fallbackUrl) ? (
                      <a
                        href={getSafeExternalUrl(fallbackUrl)!}
                        target="_blank"
                        rel="noopener noreferrer sponsored"
                        onClick={() =>
                          handleItemAffiliateClick(item, "partner", getSafeExternalUrl(fallbackUrl)!)
                        }
                        className="inline-flex items-center gap-1.5 py-2 px-3 rounded-lg text-xs font-medium bg-[#141414] hover:bg-[#2A2A2A] text-white transition-colors shadow-xs"
                      >
                        <span>Buy on Partner Store</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ) : (
                      <button
                        disabled
                        type="button"
                        className="py-1.5 px-3 bg-[#F4F2EE] border border-[#E8E4DD] text-[#A09B96] text-xs font-medium rounded-lg cursor-not-allowed"
                      >
                        Currently Unavailable
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Modal Footer */}
          <div className="p-4 sm:p-5 bg-white border-t border-[#E8E4DD] space-y-2.5">
            {look.items.length > 1 && (
              <button
                type="button"
                onClick={handleOpenAllPieces}
                className="w-full flex items-center justify-center gap-2 py-3 px-5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs sm:text-sm font-medium rounded-xl transition-colors shadow-sm group/btn"
              >
                <span>Buy Complete Look · Open All Pieces on Partner Stores</span>
                <ExternalLink className="w-4 h-4 text-[#A09B96] group-hover/btn:text-white transition-colors" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

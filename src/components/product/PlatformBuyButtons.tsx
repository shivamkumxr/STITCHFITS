"use client";

import { ExternalLink } from "lucide-react";
import { getSafeExternalUrl } from "@/lib/utils";
import { recordProductSelection, recordAffiliateClick } from "@/lib/user-tracker";
import type { PlatformAffiliateEntry, PlatformType, Product } from "@/types";

interface PlatformBuyButtonsProps {
  platforms: PlatformAffiliateEntry[];
  product?: Product;
}

// Brand SVGs designed to be recognizable yet refined and harmonious with the dark luxury aesthetic
function AjioIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-4 h-4 flex-shrink-0"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="6" fill="#1C2430" />
      <path
        d="M12 5.5L6.5 18H8.8L10 15H14L15.2 18H17.5L12 5.5ZM10.7 13.2L12 9.5L13.3 13.2H10.7Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function MyntraIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-4 h-4 flex-shrink-0"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="6" fill="#FFF5F7" stroke="#FFD8E2" strokeWidth="0.8" />
      {/* Signature Myntra overlapping vibrant ribbons */}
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

function AmazonIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-4 h-4 flex-shrink-0"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="6" fill="#232F3E" />
      <text
        x="7"
        y="13"
        fill="#FFFFFF"
        fontFamily="sans-serif"
        fontWeight="bold"
        fontSize="9"
      >
        a
      </text>
      {/* Signature Amazon smile arrow */}
      <path
        d="M7 15.5C9.5 17.5 14.5 17.5 17 14"
        stroke="#FF9900"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <path
        d="M16 13.2L17.2 14.2L15.8 15"
        fill="#FF9900"
      />
    </svg>
  );
}

function FlipkartIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="w-4 h-4 flex-shrink-0"
      aria-hidden="true"
    >
      <rect width="24" height="24" rx="6" fill="#2874F0" />
      <path
        d="M8 8.5H16L15.2 17H8.8L8 8.5Z"
        fill="#FFE500"
      />
      <path
        d="M10.5 8.5V6.8C10.5 5.8 11.3 5 12 5C12.7 5 13.5 5.8 13.5 6.8V8.5"
        stroke="#FFFFFF"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M11 11.5H13.5M11 13.5H12.8"
        stroke="#2874F0"
        strokeWidth="1"
        strokeLinecap="round"
      />
    </svg>
  );
}

const PLATFORM_CONFIG: Record<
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
    icon: AjioIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#20252D] text-white border border-[#2B3544]",
    hoverBorder: "hover:border-[#4B5563]",
  },
  myntra: {
    name: "Myntra",
    icon: MyntraIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#1E1619] text-white border border-[#3E242B]",
    hoverBorder: "hover:border-[#FF3F6C]/40",
  },
  amazon: {
    name: "Amazon",
    icon: AmazonIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#1D2128] text-white border border-[#35332A]",
    hoverBorder: "hover:border-[#FF9900]/40",
  },
  flipkart: {
    name: "Flipkart",
    icon: FlipkartIcon,
    badgeStyle: "bg-[#141414] hover:bg-[#141B26] text-white border border-[#233550]",
    hoverBorder: "hover:border-[#2874F0]/40",
  },
};

export function PlatformBuyButtons({ platforms, product }: PlatformBuyButtonsProps) {
  if (!platforms || platforms.length === 0) {
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] uppercase tracking-wider text-[#736D66] font-medium">
            Partner Store Availability
          </span>
        </div>
        <button
          disabled
          type="button"
          className="w-full py-3.5 px-4 bg-[#F4F2EE] border border-[#E8E4DD] text-[#A09B96] text-xs font-medium rounded-xl cursor-not-allowed text-center"
        >
          Currently Unavailable
        </button>
      </div>
    );
  }

  const handleClick = (platform: string, affiliateUrl: string) => {
    if (product) {
      recordProductSelection(product);
      recordAffiliateClick(product.id, platform, affiliateUrl);
    }
  };

  const isMulti = platforms.length > 1;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-wider text-[#736D66] font-medium">
          Buy from Partner Stores
        </span>
        <span className="text-[10px] text-[#8C867E]">
          Official Brand Partners
        </span>
      </div>

      <div
        className={`grid gap-2.5 ${
          isMulti
            ? "grid-cols-1 sm:grid-cols-2"
            : "grid-cols-1"
        }`}
      >
        {platforms.map(({ platform, affiliateUrl }) => {
          const safeUrl = getSafeExternalUrl(affiliateUrl);
          if (!safeUrl) return null;

          const config = PLATFORM_CONFIG[platform] || {
            name: platform.charAt(0).toUpperCase() + platform.slice(1),
            icon: () => <ExternalLink className="w-4 h-4 text-white" />,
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
              onClick={() => handleClick(platform, safeUrl)}
              className={`flex items-center justify-between gap-2.5 py-3 px-3.5 rounded-xl text-xs sm:text-sm font-medium transition-colors shadow-xs group ${config.badgeStyle} ${config.hoverBorder}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <IconComponent />
                <span className="font-semibold tracking-tight truncate">
                  Buy on {config.name}
                </span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#A09B96] group-hover:text-white transition-colors flex-shrink-0" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

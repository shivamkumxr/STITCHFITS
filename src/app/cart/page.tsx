import Link from "next/link";
import { ArrowRight, Sparkles, ExternalLink, ShieldCheck, CheckCircle } from "lucide-react";

export default function CartPage() {
  return (
    <div className="site-container py-12 sm:py-20 max-w-3xl">
      <div className="text-center space-y-4">
        <span className="text-[11px] uppercase tracking-[0.25em] text-[#C9A84C] font-medium block">
          Affiliate Styling Platform
        </span>
        <h1 className="text-2xl sm:text-4xl font-normal text-[#141414] tracking-tight font-serif">
          Direct Partner Purchasing
        </h1>
        <p className="text-sm sm:text-base text-[#736D66] max-w-xl mx-auto leading-relaxed">
          StitchFits is a curated AI fashion styling studio. Rather than maintaining an internal shopping cart, all silhouettes and outfits link directly to official verified retail partners for seamless ordering and authentic fulfillment.
        </p>
      </div>

      {/* Feature Highlights Grid */}
      <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-5 text-center flex flex-col items-center">
          <div className="w-9 h-9 rounded-full bg-[#F4F2EE] flex items-center justify-center text-[#141414] mb-3">
            <ExternalLink className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-semibold text-[#141414]">Direct Partner Stores</h3>
          <p className="text-[11px] text-[#736D66] mt-1 leading-normal">
            Buy on Ajio, Myntra, Amazon, and Flipkart with official pricing and discounts.
          </p>
        </div>

        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-5 text-center flex flex-col items-center">
          <div className="w-9 h-9 rounded-full bg-[#F4F2EE] flex items-center justify-center text-[#141414] mb-3">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <h3 className="text-xs font-semibold text-[#141414]">100% Genuine Stock</h3>
          <p className="text-[11px] text-[#736D66] mt-1 leading-normal">
            Every piece is verified directly from reputable Indian D2C and global labels.
          </p>
        </div>

        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-5 text-center flex flex-col items-center">
          <div className="w-9 h-9 rounded-full bg-[#F4F2EE] flex items-center justify-center text-[#141414] mb-3">
            <Sparkles className="w-4 h-4 text-[#C9A84C]" />
          </div>
          <h3 className="text-xs font-semibold text-[#141414]">Curated Ensembles</h3>
          <p className="text-[11px] text-[#736D66] mt-1 leading-normal">
            Coordinated head-to-toe looks with one-click multi-piece store access.
          </p>
        </div>
      </div>

      {/* Call to Actions */}
      <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href="/looks"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs sm:text-sm font-medium rounded-xl transition-colors shadow-xs"
        >
          <Sparkles className="w-4 h-4 text-[#C9A84C]" />
          Explore Curated Outfits
          <ArrowRight className="w-4 h-4" />
        </Link>
        <Link
          href="/search"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-white hover:bg-[#FAFAF8] border border-[#E8E4DD] hover:border-[#141414] text-[#141414] text-xs sm:text-sm font-medium rounded-xl transition-colors"
        >
          Browse Catalog
        </Link>
      </div>
    </div>
  );
}

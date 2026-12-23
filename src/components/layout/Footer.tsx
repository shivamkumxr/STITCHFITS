import Link from "next/link";

export function Footer() {
  return (
    <footer className="bg-[#0D0D0D] text-[#A09B96] pt-16 pb-12">
      <div className="site-container">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-10 pb-12 border-b border-[#242424]">
          {/* Brand Col */}
          <div className="md:col-span-2 max-w-sm">
            <span className="text-base font-bold tracking-[0.18em] text-[#F5F3EF]">
              STITCHFITS
            </span>
            <p className="mt-4 text-xs text-[#8C867E] leading-relaxed">
              Discover. Style. Try. Shop. Your online fashion stylist for everyday outfits, festive wear, and instant Try Now.
            </p>
          </div>

          {/* Discover */}
          <div>
            <span className="text-xs font-medium tracking-wider text-[#F5F3EF] uppercase">
              Discover
            </span>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link href="/search" className="hover:text-white transition-colors">
                  Trending
                </Link>
              </li>
              <li>
                <Link href="/search?sort=newest" className="hover:text-white transition-colors">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/looks" className="hover:text-white transition-colors">
                  Outfits
                </Link>
              </li>
              <li>
                <Link href="/search?occasion=Festive" className="hover:text-white transition-colors">
                  Stylist Curation
                </Link>
              </li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <span className="text-xs font-medium tracking-wider text-[#F5F3EF] uppercase">
              Company
            </span>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link href="/legal/terms" className="hover:text-white transition-colors">
                  About
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="hover:text-white transition-colors">
                  Careers
                </Link>
              </li>
            </ul>
          </div>

          {/* Support & Legal */}
          <div>
            <span className="text-xs font-medium tracking-wider text-[#F5F3EF] uppercase">
              Support
            </span>
            <ul className="mt-4 space-y-2.5 text-xs">
              <li>
                <Link href="/legal/shipping" className="hover:text-white transition-colors">
                  Help Center
                </Link>
              </li>
              <li>
                <Link href="/try-on" prefetch={false} className="hover:text-white transition-colors">
                  Try Now Credits
                </Link>
              </li>
              <li>
                <Link href="/legal/refunds" className="hover:text-white transition-colors">
                  Contact
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B6660]">
          <p>© 2026 StitchFits. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-4 sm:gap-6">
            <Link href="/legal/terms" className="hover:text-white transition-colors">
              Terms
            </Link>
            <Link href="/legal/privacy" className="hover:text-white transition-colors">
              Privacy
            </Link>
            <Link href="/legal/refunds" className="hover:text-white transition-colors">
              Refunds
            </Link>
            <Link href="/legal/shipping" className="hover:text-white transition-colors">
              Shipping
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

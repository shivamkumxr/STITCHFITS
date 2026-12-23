"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Heart, User, Menu, X } from "lucide-react";
import { recordSearchQuery } from "@/lib/tracking-client";

export function Navbar() {
  const [searchQuery, setSearchQuery] = useState("");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const router = useRouter();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      recordSearchQuery(searchQuery.trim());
      setMobileMenuOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#FAFAF8] border-b border-[#E8E4DD] shadow-xs">
        <div className="site-container h-16 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          {/* Brand Wordmark & Nav Links */}
          <div className="flex items-center gap-3 sm:gap-8 min-w-0">
            <Link href="/" className="inline-block flex-shrink-0">
              <span className="text-sm sm:text-lg font-bold tracking-[0.14em] sm:tracking-[0.18em] text-[#141414] whitespace-nowrap">
                STITCHFITS
              </span>
            </Link>

            <nav className="hidden lg:flex items-center gap-6 text-xs sm:text-sm font-normal text-[#141414]">
              <Link href="/search" className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                Discover
              </Link>
              <Link href="/search?gender=Women" className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                Women
              </Link>
              <Link href="/search?gender=Men" className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                Men
              </Link>
              <Link href="/looks" className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                Outfits
              </Link>
              <Link href="/stylist" className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                AI Stylist
              </Link>
              <Link href="/try-on" prefetch={false} className="hover:text-[#736D66] transition-colors whitespace-nowrap">
                Try Now
              </Link>
            </nav>
          </div>

          {/* Search Bar & Action Icons */}
          <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-md justify-end">
            <form
              onSubmit={handleSearchSubmit}
              className="relative w-full max-w-xs hidden lg:block"
            >
              <input
                id="navbar-search-input"
                name="q"
                type="text"
                aria-label="Search garments"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search 'cotton shirt', 'kurti', 'party dress'..."
                className="w-full pl-9 pr-4 py-1.5 text-xs rounded-full bg-white border border-[#E8E4DD] text-[#141414] placeholder-[#8C867E] focus:outline-none focus:border-[#444C3D] focus:ring-1 focus:ring-[#444C3D] transition-colors"
              />
              <Search className="w-3.5 h-3.5 text-[#736D66] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </form>

            {/* Quick Icons */}
            <div className="flex items-center gap-2 sm:gap-3 text-[#141414]">
              <Link
                href="/search"
                className="p-2 hover:text-[#736D66] transition-colors lg:hidden"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </Link>

              <Link
                href="/account"
                prefetch={false}
                className="p-2 hover:text-[#736D66] transition-colors"
                aria-label="Wishlist"
              >
                <Heart className="w-4 h-4" />
              </Link>

              <Link
                href="/account"
                prefetch={false}
                className="p-2 hover:text-[#736D66] transition-colors"
                aria-label="Account"
              >
                <User className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((open) => !open)}
                className="p-2 hover:text-[#736D66] transition-colors lg:hidden"
                aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="lg:hidden border-t border-[#E8E4DD] bg-[#FAFAF8] px-4 py-3 shadow-sm"
          >
            <div className="flex flex-col space-y-1 text-sm text-[#141414]">
              {[
                { href: "/search", label: "Discover", prefetch: true },
                { href: "/search?gender=Women", label: "Women", prefetch: true },
                { href: "/search?gender=Men", label: "Men", prefetch: true },
                { href: "/looks", label: "Outfits", prefetch: true },
                { href: "/stylist", label: "AI Stylist", prefetch: true },
                { href: "/try-on", label: "Try Now", prefetch: false },
                { href: "/account", label: "Account", prefetch: false },
              ].map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch={item.prefetch}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-2.5 px-2 rounded-lg hover:bg-[#F4F2EE] transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </header>
      <div className="h-16 w-full flex-shrink-0" aria-hidden="true" />
    </>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Heart, User } from "lucide-react";
import { recordSearchQuery } from "@/lib/user-tracker";

export function Navbar() {
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      recordSearchQuery(searchQuery.trim());
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header className="fixed top-0 left-0 right-0 z-40 bg-[#FAFAF8] border-b border-[#E8E4DD] shadow-xs">
        <div className="site-container h-16 flex items-center justify-between gap-4">
          {/* Brand Wordmark & Nav Links */}
          <div className="flex items-center gap-8">
            <Link href="/" className="inline-block flex-shrink-0">
              <span className="text-base sm:text-lg font-bold tracking-[0.18em] text-[#141414]">
                STITCHFITS
              </span>
            </Link>

            <nav className="hidden md:flex items-center gap-6 text-xs sm:text-sm font-normal text-[#141414]">
              <Link href="/search" className="hover:text-[#736D66] transition-colors">
                Discover
              </Link>
              <Link href="/search?gender=Women" className="hover:text-[#736D66] transition-colors">
                Women
              </Link>
              <Link href="/search?gender=Men" className="hover:text-[#736D66] transition-colors">
                Men
              </Link>
              <Link href="/looks" className="hover:text-[#736D66] transition-colors">
                Outfits
              </Link>
              <Link href="/stylist" className="hover:text-[#736D66] transition-colors">
                AI Stylist
              </Link>
              <Link href="/try-on" className="hover:text-[#736D66] transition-colors">
                Try Now
              </Link>
            </nav>
          </div>

          {/* Search Bar & Action Icons */}
          <div className="flex items-center gap-3 sm:gap-4 flex-1 max-w-md justify-end">
            <form
              onSubmit={handleSearchSubmit}
              className="relative w-full max-w-xs hidden sm:block"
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
                className="p-2 hover:text-[#736D66] transition-colors sm:hidden"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </Link>

              <Link
                href="/account"
                className="p-2 hover:text-[#736D66] transition-colors"
                aria-label="Wishlist"
              >
                <Heart className="w-4 h-4" />
              </Link>

              <Link
                href="/account"
                className="p-2 hover:text-[#736D66] transition-colors"
                aria-label="Account"
              >
                <User className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </header>
      <div className="h-16 w-full flex-shrink-0" aria-hidden="true" />
    </>
  );
}

import Link from "next/link";
import Image from "next/image";
import { cookies } from "next/headers";
import { ArrowRight } from "lucide-react";
import { HeroSection } from "@/components/home/HeroSection";
import { ValuePropStrip } from "@/components/home/ValuePropStrip";
import { TrendingGrid } from "@/components/home/TrendingGrid";
import { ProductCard } from "@/components/product/ProductCard";
import { ShopTheLookSection } from "@/components/home/ShopTheLookSection";
import { queryCatalogProducts, listCuratedLooks } from "@/lib/catalog/repository";
import { getCatalogRecommendations } from "@/lib/recommendations/engine";
import { createClient } from "@/lib/supabase/server";
import type { Product } from "@/types";
import type { CuratedLook } from "@/lib/data/looks-data";

export const dynamic = "force-dynamic";

function slimProductForHome(p: Product): Product {
  const uniqueImages = p.image_urls.length > 0 ? p.image_urls.slice(0, 2) : p.images?.slice(0, 2) || [];
  const primaryPlatform = p.availablePlatforms?.slice(0, 2) || [];
  return {
    id: p.id,
    slug: p.slug ?? null,
    title: p.title,
    description: null,
    brand: p.brand,
    gender: p.gender,
    category: p.category,
    subcategory: p.subcategory ?? null,
    occasion: p.occasion,
    colors: p.colors.slice(0, 4),
    sizes: [],
    tags: [],
    price: p.price,
    mrp: p.mrp,
    stock: p.stock,
    is_available: p.is_available,
    is_affiliate: p.is_affiliate,
    affiliate_link: p.affiliate_link ?? null,
    image_urls: uniqueImages,
    images: [],
    availablePlatforms: primaryPlatform,
    platforms: [],
    thumbnail_url: p.thumbnail_url || uniqueImages[0] || null,
    popularity_score: p.popularity_score,
    created_at: p.created_at,
    updated_at: p.updated_at,
  };
}

function slimLookForHome(look: CuratedLook): CuratedLook {
  return {
    ...look,
    editorialNotes: "",
    stylingTips: [],
    tags: [],
    images: (look.images && look.images.length > 0 ? look.images : [look.modelImage]).slice(0, 2),
    items: look.items.map((item) => ({
      label: item.label,
      tag: item.tag,
      product: slimProductForHome(item.product),
    })),
  };
}

export default async function HomePage() {
  let userId: string | null = null;
  const cookieStore = await cookies();
  const hasAuthCookie = cookieStore
    .getAll()
    .some((cookie) => cookie.name.startsWith("sb-") && cookie.name.includes("auth-token"));

  if (hasAuthCookie) {
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      userId = user?.id ?? null;
    } catch {
      userId = null;
    }
  }

  const [{ products: trendingRaw }, recs, looksRaw] = await Promise.all([
    queryCatalogProducts({ sort: "popularity", limit: 24 }),
    getCatalogRecommendations({ userId, limit: 6 }),
    listCuratedLooks(),
  ]);
  const trendingProducts = trendingRaw.map(slimProductForHome);
  const curatedProducts = recs.products.map(slimProductForHome);
  const looks = looksRaw.slice(0, 5).map(slimLookForHome);

  return (
    <div className="flex flex-col gap-12 sm:gap-16 pb-20">
      {/* 1. Hero Section */}
      <HeroSection />

      {/* 2. Value Prop Strip (01 to 04) */}
      <ValuePropStrip />

      {/* 3. Trending now Section — filterable */}
      <TrendingGrid products={trendingProducts} />

      {/* 4. Recommended for you Section */}
      <section className="site-container w-full">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="text-lg sm:text-xl font-medium tracking-tight text-[#141414]">
              Curated for your style
            </h2>
            <p className="text-xs text-[#736D66] mt-0.5">
              Outfits matched to what you like
            </p>
          </div>
          <Link
            href="/search"
            className="text-xs font-normal text-[#736D66] hover:text-[#141414] flex items-center gap-1 transition-colors"
          >
            View all
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 sm:gap-6">
          {curatedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* 5. Shop the look Section */}
      <ShopTheLookSection looks={looks} />

      {/* 6. Not sure where to start? (Outfit Builder with Flatlay) */}
      <section className="site-container w-full">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center bg-[#F4F2EE] rounded-2xl p-8 sm:p-12">
          {/* Left: Text & CTA */}
          <div className="max-w-md">
            <h2 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#141414] leading-tight">
              Not sure where to start?
            </h2>
            <p className="mt-4 text-xs sm:text-sm text-[#736D66] leading-relaxed">
              Our Stylist helps you create complete outfits around any piece — just upload a photo or describe what you want.
            </p>

            <Link
              href="/stylist"
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#444C3D] hover:bg-[#373D31] text-white text-xs sm:text-sm font-medium rounded-md transition-colors"
            >
              Style my outfit
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Right: Outfit Flatlay Visual */}
          <div className="relative aspect-[4/3] w-full rounded-xl overflow-hidden bg-white shadow-sm">
            <Image
              src="https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1000&q=80"
              alt="Flatlay of styled garments and accessories"
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover object-center"
            />
          </div>
        </div>
      </section>
    </div>
  );
}

import type { Product } from "@/types";

const BASE_TIMESTAMP = "2026-09-04T00:00:00Z";

export const SAMPLE_TRENDING_PRODUCTS: Product[] = [
  {
    id: "prod-1",
    title: "Pleated Midi Skirt",
    brand: "Aurora Studio",
    price: 249000, // ₹2,490
    mrp: 329000,
    category: "Skirts",
    subcategory: "Midi",
    gender: "Women",
    occasion: "Casual",
    colors: ["Green", "Cream"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["pleated", "midi", "accordion", "summer"],
    stock: 24,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/aurora-studio-pleated-midi-skirt/p/461829011_green?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80",
      "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80",
      "https://images.unsplash.com/photo-1576995853123-5a10305d93c0?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/aurora-studio-pleated-midi-skirt/p/461829011_green?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/skirts/aurora-studio/pleated-midi-skirt/19482910/buy?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1583496661160-fb5886a0aaaa?w=800&q=80",
    popularity_score: 95,
    description:
      "Flowy accordion pleated midi skirt with a soft, stretchy waistband. Pairs easily with shirts, blazers, or fitted tops.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-2",
    title: "Oversized Linen Shirt",
    brand: "Cobalt & Co",
    price: 199000, // ₹1,990
    mrp: 249000,
    category: "Shirts",
    subcategory: "Linen",
    gender: "Unisex",
    occasion: "Casual",
    colors: ["Beige", "Sand"],
    sizes: ["S", "M", "L", "XL"],
    tags: ["linen", "oversized", "breathable", "summer", "minimal"],
    stock: 18,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/shirts/cobalt-co/oversized-linen-shirt/18392019/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/shirts/cobalt-co/oversized-linen-shirt/18392019/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B08LINENSHIRT?tag=stitchfits-21",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
    popularity_score: 92,
    description:
      "Breathable pure linen shirt with a loose, relaxed fit. Perfect for hot summer days, college, and casual outings.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-3",
    title: "Structured Leather Tote",
    brand: "Marrow Goods",
    price: 479000, // ₹4,790
    mrp: 599000,
    category: "Accessories",
    subcategory: "Bags",
    gender: "Women",
    occasion: "Office",
    colors: ["Cognac", "Brown"],
    sizes: ["One Size"],
    tags: ["leather", "tote", "handcrafted", "office", "formal"],
    stock: 12,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/marrow-goods-structured-leather-tote/p/469918231_brown?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&q=80",
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&q=80",
      "https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/marrow-goods-structured-leather-tote/p/469918231_brown?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B07LEATHERTOTE?tag=stitchfits-21",
      },
      {
        platform: "flipkart",
        affiliateUrl:
          "https://www.flipkart.com/marrow-goods-structured-leather-tote/p/itmstitch33?affid=stitchfits",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?w=800&q=80",
    popularity_score: 88,
    description:
      "Spacious full-grain cognac leather tote bag with an inside laptop sleeve. Ideal for office work, college, and daily travel.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-4",
    title: "Tailored Wide Trousers",
    brand: "Threadline",
    price: 229000, // ₹2,290
    mrp: 299000,
    category: "Trousers",
    subcategory: "Wide Leg",
    gender: "Women",
    occasion: "Office",
    colors: ["Charcoal", "Black"],
    sizes: ["26", "28", "30", "32", "S", "M", "L"],
    tags: ["tailored", "wide leg", "pleated", "minimal", "formal", "office"],
    stock: 20,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/threadline-tailored-wide-trousers/p/462981772_charcoal?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80",
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80",
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/threadline-tailored-wide-trousers/p/462981772_charcoal?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/threadline-tailored-wide-trousers/itmstitch4?affid=stitchfits",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B0STITCH04?tag=stitchfits-21",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1509551388413-e18d0ac5d495?w=800&q=80",
    popularity_score: 89,
    description:
      "High-waist wide-leg charcoal formal trousers with front pleats. Clean, smart fit for office and smart-casual wear.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-5",
    title: "Ribbed Knit Sweater",
    brand: "Loom & Field",
    price: 179000, // ₹1,790
    mrp: 229000,
    category: "Sweaters",
    subcategory: "Knitwear",
    gender: "Unisex",
    occasion: "Casual",
    colors: ["Rust", "Terracotta"],
    sizes: ["S", "M", "L", "XL"],
    tags: ["ribbed", "knit", "sweater", "warm", "casual"],
    stock: 15,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/sweaters/loom-field/ribbed-knit-sweater/17283921/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/sweaters/loom-field/ribbed-knit-sweater/17283921/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/loom-field-ribbed-knit-sweater/p/461298452_rust?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
    popularity_score: 82,
    description:
      "Soft and cozy ribbed knit sweater in earthy terracotta rust. Keeps you warm and stylish during mild winter and air-conditioned offices.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-6",
    title: "Tailored Wool Blazer",
    brand: "Studio Atelier",
    price: 449000, // ₹4,490
    mrp: 599000,
    category: "Outerwear",
    subcategory: "Blazers",
    gender: "Women",
    occasion: "Office",
    colors: ["Beige", "Camel"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["blazer", "wool", "tailored", "minimal", "formal", "office"],
    stock: 16,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/studio-atelier-tailored-wool-blazer/p/462991001_beige?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80",
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80",
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/studio-atelier-tailored-wool-blazer/p/462991001_beige?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/blazers/studio-atelier/tailored-wool-blazer/19283746/buy?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&q=80",
    popularity_score: 93,
    description:
      "Smart tailored beige blazer with a modern relaxed fit. Perfect for office wear, interviews, and dinner evenings.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
];

export const SAMPLE_RECOMMENDED_PRODUCTS: Product[] = [
  {
    id: "prod-7",
    title: "Floral Wrap Dress",
    brand: "Petals & Thread",
    price: 319000, // ₹3,190
    mrp: 399000,
    category: "Dresses",
    subcategory: "Wrap Dress",
    gender: "Women",
    occasion: "Festive",
    colors: ["Red", "Blush", "Floral"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["floral", "wrap", "dress", "festive"],
    stock: 14,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/dresses/petals-thread/floral-wrap-dress/19823412/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/dresses/petals-thread/floral-wrap-dress/19823412/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/petals-thread-women-floral-wrap-dress/p/461239871_red?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B09STITCHFITS7?tag=stitchfits-21",
      },
      {
        platform: "flipkart",
        affiliateUrl:
          "https://www.flipkart.com/petals-thread-floral-wrap-dress/p/itmstitch77?affid=stitchfits",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
    popularity_score: 93,
    description:
      "Breezy floral wrap dress in lightweight georgette with a flattering waist tie. Great for festive gatherings and date nights.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-8",
    title: "Chunky Knit Cardigan",
    brand: "Hearth Studio",
    price: 289000, // ₹2,890
    mrp: 349000,
    category: "Sweaters",
    subcategory: "Cardigan",
    gender: "Women",
    occasion: "Casual",
    colors: ["Cream", "Oatmeal"],
    sizes: ["S", "M", "L"],
    tags: ["cardigan", "chunky", "knit", "winter", "minimal"],
    stock: 16,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/hearth-studio-chunky-knit-cardigan/p/461029381_cream?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80",
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80",
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/hearth-studio-chunky-knit-cardigan/p/461029381_cream?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/sweaters/hearth-studio/chunky-knit-cardigan/18492019/buy?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1434389677669-e08b4cac3105?w=800&q=80",
    popularity_score: 87,
    description:
      "Cozy warm knitted cardigan with front buttons and dropped shoulders. Easy to layer over tees and tops.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-9",
    title: "Minimal Gold Pendant",
    brand: "Glint Jewels",
    price: 149000, // ₹1,490
    mrp: 199000,
    category: "Accessories",
    subcategory: "Jewelry",
    gender: "Women",
    occasion: "Festive",
    colors: ["Gold"],
    sizes: ["One Size"],
    tags: ["jewelry", "pendant", "minimal", "gold", "festive"],
    stock: 30,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/jewelry/glint-jewels/minimal-gold-pendant/17392810/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80",
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80",
      "https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/jewelry/glint-jewels/minimal-gold-pendant/17392810/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B08PENDANTGOLD?tag=stitchfits-21",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=800&q=80",
    popularity_score: 90,
    description:
      "18k gold-plated hammered pendant necklace with an adjustable chain. Simple everyday jewelry that goes with any outfit.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-10",
    title: "White Leather Sneakers",
    brand: "Stride Co",
    price: 399000, // ₹3,990
    mrp: 499000,
    category: "Footwear",
    subcategory: "Sneakers",
    gender: "Unisex",
    occasion: "Casual",
    colors: ["White"],
    sizes: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "S", "M", "L", "XL"],
    tags: ["sneakers", "leather", "white", "minimal", "streetwear"],
    stock: 22,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/stride-co-white-leather-sneakers/p/461998231_white?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80",
      "https://images.unsplash.com/photo-1595950653106-6c9ebd614d3a?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/stride-co-white-leather-sneakers/p/461998231_white?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/shoes/stride-co/white-leather-sneakers/19382019/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "flipkart",
        affiliateUrl:
          "https://www.flipkart.com/stride-co-white-sneakers/p/itmsneaker10?affid=stitchfits",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=800&q=80",
    popularity_score: 91,
    description:
      "Comfortable white leather sneakers with cushioned soles. Perfect for daily walking, college, and casual weekends.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-11",
    title: "Abstract Silk Scarf",
    brand: "Weave House",
    price: 99000, // ₹990
    mrp: 149000,
    category: "Accessories",
    subcategory: "Scarves",
    gender: "Women",
    occasion: "Casual",
    colors: ["Teal", "Multi"],
    sizes: ["One Size"],
    tags: ["silk", "scarf", "abstract", "accessory"],
    stock: 25,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/accessories/weave-house/abstract-silk-scarf/18293849/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=800&q=80",
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=800&q=80",
      "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/accessories/weave-house/abstract-silk-scarf/18293849/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/weave-house-abstract-silk-scarf/p/461298371_teal?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1601924994987-69e26d50dc26?w=800&q=80",
    popularity_score: 80,
    description:
      "Soft silk scarf with colorful printed designs. Adds an elegant touch around your neck or tied to your handbag.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-12",
    title: "Silk Satin Slip Dress",
    brand: "Aura Studio",
    price: 369000, // ₹3,690
    mrp: 459000,
    category: "Dresses",
    subcategory: "Slip Dress",
    gender: "Women",
    occasion: "Party",
    colors: ["Champagne", "Ivory"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["silk", "satin", "slip dress", "minimal", "date night", "party"],
    stock: 19,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/dresses/aura-studio/silk-satin-slip-dress/20192834/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/dresses/aura-studio/silk-satin-slip-dress/20192834/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/aura-studio-silk-satin-slip-dress/p/461982734_champagne?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=800&q=80",
    popularity_score: 86,
    description:
      "Smooth champagne silk slip dress with delicate straps. Elegant choice for party nights and special celebrations.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
];

export const SAMPLE_MENS_PRODUCTS: Product[] = [
  {
    id: "prod-13",
    title: "Mandarin Collar Cotton Shirt",
    brand: "Vastra Loom",
    price: 219000, // ₹2,190
    mrp: 289000,
    category: "Shirts",
    subcategory: "Band Collar",
    gender: "Men",
    occasion: "Festive",
    colors: ["Ivory", "Beige"],
    sizes: ["S", "M", "L", "XL"],
    tags: ["cotton", "mandarin", "shirt", "festive", "minimal"],
    stock: 20,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/shirts/vastra-loom/mandarin-collar-cotton-shirt/21093811/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80",
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80",
      "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/shirts/vastra-loom/mandarin-collar-cotton-shirt/21093811/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/vastra-loom-mandarin-cotton-shirt/p/463110291_ivory?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1602810318383-e386cc2a3ccf?w=800&q=80",
    popularity_score: 91,
    description:
      "Breathable long-staple cotton shirt with a clean mandarin collar. Works effortlessly for festive dinners and smart-casual evenings.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-14",
    title: "Heavyweight Supima Crew Tee",
    brand: "Kora Basics",
    price: 129000, // ₹1,290
    mrp: 169000,
    category: "T-Shirts",
    subcategory: "Crewneck",
    gender: "Men",
    occasion: "Casual",
    colors: ["Black", "White"],
    sizes: ["XS", "S", "M", "L", "XL"],
    tags: ["supima", "t-shirt", "minimal", "casual", "streetwear"],
    stock: 32,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/kora-basics-supima-crew-tee/p/463190221_black?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80",
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80",
      "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/kora-basics-supima-crew-tee/p/463190221_black?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B09SUPIMACREW?tag=stitchfits-21",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?w=800&q=80",
    popularity_score: 89,
    description:
      "240 GSM combed Supima cotton t-shirt with a structured neckline that holds its shape all day.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-15",
    title: "Pleated Relaxed Wool Trousers",
    brand: "Threadline",
    price: 299000, // ₹2,990
    mrp: 389000,
    category: "Trousers",
    subcategory: "Tailored",
    gender: "Men",
    occasion: "Office",
    colors: ["Charcoal", "Black"],
    sizes: ["S", "M", "L", "XL", "30", "32", "34"],
    tags: ["trousers", "pleated", "office", "formal", "minimal"],
    stock: 18,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/trousers/threadline/pleated-relaxed-wool-trousers/21400912/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80",
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80",
      "https://images.unsplash.com/photo-1594633312681-425c7b97ccd1?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/trousers/threadline/pleated-relaxed-wool-trousers/21400912/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/threadline-mens-pleated-trousers/p/463201881_charcoal?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1473966968600-fa801b869a1a?w=800&q=80",
    popularity_score: 90,
    description:
      "Single-pleat tailored men's trousers in lightweight wool-blend twill with an easy tapered drape for office and evening wear.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-16",
    title: "Structured Twill Overshirt",
    brand: "Cobalt & Co",
    price: 349000, // ₹3,490
    mrp: 449000,
    category: "Outerwear",
    subcategory: "Overshirt",
    gender: "Men",
    occasion: "Travel",
    colors: ["Olive", "Charcoal"],
    sizes: ["S", "M", "L", "XL"],
    tags: ["overshirt", "jacket", "travel", "streetwear", "minimal"],
    stock: 14,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/cobalt-co-structured-twill-overshirt/p/463310442_olive?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80",
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80",
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/cobalt-co-structured-twill-overshirt/p/463310442_olive?utm_source=stitchfits_affiliate",
      },
      {
        platform: "flipkart",
        affiliateUrl:
          "https://www.flipkart.com/cobalt-co-twill-overshirt/p/itmovershirt16?affid=stitchfits",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1591047139829-d91aecb6caea?w=800&q=80",
    popularity_score: 87,
    description:
      "Brushed cotton-twill utility overshirt built for layering on flights, weekend getaways, and mild evenings.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-17",
    title: "Merino Knit Polo Sweater",
    brand: "Loom & Field",
    price: 269000, // ₹2,690
    mrp: 349000,
    category: "Sweaters",
    subcategory: "Knit Polo",
    gender: "Men",
    occasion: "Date night",
    colors: ["Navy", "Cream"],
    sizes: ["S", "M", "L", "XL"],
    tags: ["sweater", "merino", "knit", "date night", "minimal"],
    stock: 15,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/sweaters/loom-field/merino-knit-polo/21499821/buy?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80",
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80",
      "https://images.unsplash.com/photo-1576871337622-98d48d1cf531?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/sweaters/loom-field/merino-knit-polo/21499821/buy?utm_source=stitchfits_affiliate",
      },
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B09MERINOPOLO?tag=stitchfits-21",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1617137984095-74e4e5e3613f?w=800&q=80",
    popularity_score: 88,
    description:
      "Fine-gauge merino wool polo sweater with an open collar and ribbed cuffs. Refined evening layer for dinner dates.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "prod-18",
    title: "Hand-Stitched Suede Loafers",
    brand: "Stride Co",
    price: 449000, // ₹4,490
    mrp: 569000,
    category: "Footwear",
    subcategory: "Loafers",
    gender: "Men",
    occasion: "Party",
    colors: ["Brown", "Tan"],
    sizes: ["UK 7", "UK 8", "UK 9", "UK 10"],
    tags: ["loafers", "suede", "party", "formal", "footwear"],
    stock: 12,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/stride-co-suede-loafers/p/463489012_brown?utm_source=stitchfits_affiliate",
    image_urls: [
      "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&q=80",
    ],
    images: [
      "https://images.unsplash.com/photo-1533867617858-e7b97e060509?w=800&q=80",
    ],
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/stride-co-suede-loafers/p/463489012_brown?utm_source=stitchfits_affiliate",
      },
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/casual-shoes/stride-co/suede-loafers/21588901/buy?utm_source=stitchfits_affiliate",
      },
    ],
    thumbnail_url:
      "https://images.unsplash.com/photo-1614252369475-531eba835eb6?w=800&q=80",
    popularity_score: 86,
    description:
      "Supple brown suede penny loafers with cushioned leather insoles. Pairs sharply with tailored trousers and evening shirts.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
];

export const GENZ_LOOK_PRODUCTS: Product[] = [
  {
    id: "look-corset-1",
    title: "Sculpted Strapless Corset",
    brand: "Atelier Noir",
    price: 289000,
    mrp: 379000,
    category: "Tops",
    subcategory: "Corsets",
    gender: "Women",
    occasion: "Party",
    colors: ["Black"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["corset", "strapless", "sweetheart", "evening", "genz", "party"],
    stock: 15,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/atelier-noir-sculpted-corset/p/461234891_black?utm_source=stitchfits_affiliate",
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/atelier-noir-sculpted-corset/p/461234891_black?utm_source=stitchfits_affiliate",
      },
    ],
    image_urls: ["/images/look-item-corset.jpg", "/images/shop-the-look-v3.jpg"],
    images: ["/images/look-item-corset.jpg", "/images/shop-the-look-v3.jpg"],
    thumbnail_url: "/images/look-item-corset.jpg",
    popularity_score: 98,
    description:
      "Fitted black strapless corset top. Soft boning gives a flattering shape for evening parties.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "look-trousers-1",
    title: "Fluid Wide-Leg Trousers",
    brand: "Threadline",
    price: 249000,
    mrp: 329000,
    category: "Trousers",
    subcategory: "Wide Leg",
    gender: "Women",
    occasion: "Party",
    colors: ["Charcoal"],
    sizes: ["26", "28", "30", "32"],
    tags: ["wide leg", "tailored", "charcoal", "pleated", "belted"],
    stock: 22,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/trousers/threadline-fluid-wide-leg-trousers/19283741/buy?utm_source=stitchfits_affiliate",
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/trousers/threadline-fluid-wide-leg-trousers/19283741/buy?utm_source=stitchfits_affiliate",
      },
    ],
    image_urls: ["/images/look-item-trousers.jpg", "/images/hero-model-v2.jpg"],
    images: ["/images/look-item-trousers.jpg", "/images/hero-model-v2.jpg"],
    thumbnail_url: "/images/look-item-trousers.jpg",
    popularity_score: 95,
    description:
      "High-waist wide-leg charcoal trousers with front pleats. Super comfortable for all-day wear.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "look-bag-1",
    title: "Petite Leather Shoulder Bag",
    brand: "Marrow Goods",
    price: 349000,
    mrp: 449000,
    category: "Accessories",
    subcategory: "Bags",
    gender: "Women",
    occasion: "Party",
    colors: ["Noir"],
    sizes: ["One Size"],
    tags: ["shoulder bag", "leather", "gold chain", "minimal"],
    stock: 14,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.amazon.in/dp/B08LEATHERBAG1?tag=stitchfits-21",
    availablePlatforms: [
      {
        platform: "amazon",
        affiliateUrl:
          "https://www.amazon.in/dp/B08LEATHERBAG1?tag=stitchfits-21",
      },
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/marrow-goods-shoulder-bag/p/itmstitchbag1?affid=stitchfits",
      },
    ],
    image_urls: ["/images/look-item-bag.jpg", "/images/look-item-clutch.jpg"],
    images: ["/images/look-item-bag.jpg", "/images/look-item-clutch.jpg"],
    thumbnail_url: "/images/look-item-bag.jpg",
    popularity_score: 93,
    description:
      "Compact black leather shoulder bag with a stylish gold chain. Fits your phone, keys, and cards easily.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
];

export const LOOK_EXCLUSIVE_PRODUCTS: Product[] = [
  {
    id: "look-blazer-2",
    title: "Tailored Linen Blazer",
    brand: "Cobalt & Co",
    price: 449000,
    mrp: 599000,
    category: "Outerwear",
    subcategory: "Blazers",
    gender: "Women",
    occasion: "Casual",
    colors: ["Beige", "Natural Beige"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["linen", "blazer", "tailored", "summer"],
    stock: 12,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/cobalt-co-beige-linen-blazer/p/461829023_beige?utm_source=stitchfits_affiliate",
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/cobalt-co-beige-linen-blazer/p/461829023_beige?utm_source=stitchfits_affiliate",
      },
    ],
    image_urls: ["/images/look-item-blazer.jpg"],
    images: ["/images/look-item-blazer.jpg"],
    thumbnail_url: "/images/look-item-blazer.jpg",
    popularity_score: 94,
    description:
      "Single-breasted pure European linen blazer with notched lapels.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "look-halter-3",
    title: "Silk Satin Halter Top",
    brand: "Atelier Noir",
    price: 249000,
    mrp: 349000,
    category: "Tops",
    subcategory: "Halter",
    gender: "Women",
    occasion: "Date night",
    colors: ["Brown", "Espresso Brown"],
    sizes: ["XS", "S", "M", "L"],
    tags: ["silk", "satin", "halter", "evening", "date night"],
    stock: 18,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.myntra.com/tops/atelier-noir/satin-halter-top/19827361/buy?utm_source=stitchfits_affiliate",
    availablePlatforms: [
      {
        platform: "myntra",
        affiliateUrl:
          "https://www.myntra.com/tops/atelier-noir/satin-halter-top/19827361/buy?utm_source=stitchfits_affiliate",
      },
    ],
    image_urls: ["/images/look-item-halter.jpg"],
    images: ["/images/look-item-halter.jpg"],
    thumbnail_url: "/images/look-item-halter.jpg",
    popularity_score: 96,
    description:
      "Soft chocolate brown silk satin halter top. Drapes comfortably for dinner dates and parties.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "look-trousers-3",
    title: "Ivory Tailored Palazzo",
    brand: "Threadline",
    price: 289000,
    mrp: 379000,
    category: "Trousers",
    subcategory: "Palazzo",
    gender: "Women",
    occasion: "Date night",
    colors: ["Ivory"],
    sizes: ["26", "28", "30", "32"],
    tags: ["tailored", "ivory", "palazzo", "wide leg"],
    stock: 19,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.ajio.com/threadline-ivory-wide-leg-palazzo/p/462981992_ivory?utm_source=stitchfits_affiliate",
    availablePlatforms: [
      {
        platform: "ajio",
        affiliateUrl:
          "https://www.ajio.com/threadline-ivory-wide-leg-palazzo/p/462981992_ivory?utm_source=stitchfits_affiliate",
      },
    ],
    image_urls: ["/images/look-item-ivory-trousers.jpg"],
    images: ["/images/look-item-ivory-trousers.jpg"],
    thumbnail_url: "/images/look-item-ivory-trousers.jpg",
    popularity_score: 93,
    description:
      "Crisp ivory wide-leg palazzo trousers. Comfortable and elegant for festive and evening wear.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
  {
    id: "look-clutch-3",
    title: "Woven Leather Clutch",
    brand: "Marrow Goods",
    price: 289000,
    mrp: 399000,
    category: "Accessories",
    subcategory: "Bags",
    gender: "Women",
    occasion: "Date night",
    colors: ["Brown", "Espresso"],
    sizes: ["One Size"],
    tags: ["woven", "clutch", "leather", "intrecciato"],
    stock: 14,
    is_available: true,
    is_affiliate: true,
    affiliate_link:
      "https://www.flipkart.com/marrow-goods-woven-clutch/p/itmstitchclutch3?affid=stitchfits",
    availablePlatforms: [
      {
        platform: "flipkart",
        affiliateUrl:
          "https://www.flipkart.com/marrow-goods-woven-clutch/p/itmstitchclutch3?affid=stitchfits",
      },
    ],
    image_urls: ["/images/look-item-clutch.jpg"],
    images: ["/images/look-item-clutch.jpg"],
    thumbnail_url: "/images/look-item-clutch.jpg",
    popularity_score: 92,
    description:
      "Handwoven brown leather clutch bag with a secure metallic lock. Great for evening outings.",
    created_at: BASE_TIMESTAMP,
    updated_at: BASE_TIMESTAMP,
  },
];

export const ALL_SAMPLE_PRODUCTS: Product[] = [
  ...SAMPLE_TRENDING_PRODUCTS,
  ...SAMPLE_RECOMMENDED_PRODUCTS,
  ...SAMPLE_MENS_PRODUCTS,
  ...GENZ_LOOK_PRODUCTS,
  ...LOOK_EXCLUSIVE_PRODUCTS,
];

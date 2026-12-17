import type { Product } from "@/types";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";

export interface CuratedLook {
  id: string;
  tag: string;
  title: string;
  occasion: string;
  description: string;
  editorialNotes: string;
  stylingTips: string[];
  modelImage: string;
  images?: string[];
  modelAlt: string;
  tags: string[];
  items: {
    product: Product;
    label: string;
    tag: string;
  }[];
}

function getCanonicalProduct(id: string): Product {
  const product = ALL_SAMPLE_PRODUCTS.find((p) => p.id === id);
  if (!product) {
    throw new Error(`Missing canonical sample product "${id}" for curated look.`);
  }
  return product;
}

export const ALL_CURATED_LOOKS: CuratedLook[] = [
  {
    id: "look-after-dark",
    tag: "Look 01 · Party Wear",
    title: "Black Corset Look",
    occasion: "Party",
    description:
      "Fitted black strapless corset top paired with comfortable wide-leg charcoal trousers and a chic shoulder bag. Perfect for evening parties, clubbing, and dinner outings with friends.",
    editorialNotes:
      "A sleek party outfit designed for weekend clubbing and birthday dinners. The structured corset gives a great shape while the loose trousers keep you comfortable all night.",
    stylingTips: [
      "Layer with an oversized blazer draped over your shoulders if it gets chilly.",
      "Pair with comfortable block heels or stylish flat loafers.",
      "Add a simple gold necklace or hoop earrings to complete the outfit.",
    ],
    modelImage: "/images/shop-the-look-v3.jpg",
    images: ["/images/shop-the-look-v3.jpg", "/images/look-item-corset.jpg"],
    modelAlt: "Model wearing sculpted black corset and charcoal wide-leg trousers",
    tags: ["corset", "evening", "noir", "party", "trousers", "tailoring", "strapless"],
    items: [
      {
        product: getCanonicalProduct("look-corset-1"),
        label: "Sculpted Corset",
        tag: "Top",
      },
      {
        product: getCanonicalProduct("look-trousers-1"),
        label: "Fluid Trousers",
        tag: "Bottom",
      },
      {
        product: getCanonicalProduct("look-bag-1"),
        label: "Leather Shoulder Bag",
        tag: "Bag",
      },
    ],
  },
  {
    id: "look-sunlit-atelier",
    tag: "Look 02 · Everyday Casual",
    title: "Beige Linen Look",
    occasion: "Casual",
    description:
      "Lightweight beige linen blazer with a pleated cream midi skirt and brown leather handbag. Easy and elegant for daytime outings, Sunday brunch, and cafe dates.",
    editorialNotes:
      "An easygoing daytime outfit made for Sunday brunch, casual meetings, and cafe dates. Breathable linen fabric keeps you cool and stylish in Indian weather.",
    stylingTips: [
      "Roll the blazer sleeves up slightly for a casual, relaxed daytime look.",
      "Wear with comfortable leather slides, juttis, or neutral sandals.",
      "Add a small pendant necklace for an effortless everyday finish.",
    ],
    modelImage: "/images/shop-the-look.jpg",
    images: ["/images/shop-the-look.jpg", "/images/look-item-blazer.jpg"],
    modelAlt: "Model wearing tailored beige linen blazer and cream pleated skirt",
    tags: ["linen", "blazer", "skirt", "pleated", "summer", "casual", "resort"],
    items: [
      {
        product: getCanonicalProduct("look-blazer-2"),
        label: "Linen Blazer",
        tag: "Layer",
      },
      {
        product: getCanonicalProduct("prod-1"),
        label: "Pleated Midi Skirt",
        tag: "Bottom",
      },
      {
        product: getCanonicalProduct("prod-3"),
        label: "Structured Handbag",
        tag: "Bag",
      },
    ],
  },
  {
    id: "look-penthouse-minimal",
    tag: "Look 03 · Date Night",
    title: "Satin Dinner Look",
    occasion: "Dinner",
    description:
      "Chocolate brown silk satin halter top paired with high-waist ivory palazzo pants and a hand-woven clutch. Classy and comfortable for dinner dates and cocktail evenings.",
    editorialNotes:
      "A classy evening outfit designed for romantic dinners, rooftop lounges, and cocktail parties. The soft satin top drapes gracefully over wide-leg ivory trousers.",
    stylingTips: [
      "Tie your hair in a sleek low bun or soft waves to highlight the halter neckline.",
      "Accessorize with simple gold hoops and delicate rings.",
      "Finish with strappy heels or comfortable wedges.",
    ],
    modelImage: "/images/shop-the-look-3.jpg",
    images: ["/images/shop-the-look-3.jpg", "/images/look-item-halter.jpg"],
    modelAlt: "Model wearing chocolate silk halter top and ivory wide-leg trousers",
    tags: ["silk", "satin", "halter", "ivory", "palazzo", "evening", "dinner"],
    items: [
      {
        product: getCanonicalProduct("look-halter-3"),
        label: "Silk Satin Halter",
        tag: "Top",
      },
      {
        product: getCanonicalProduct("look-trousers-3"),
        label: "Ivory Palazzo",
        tag: "Bottom",
      },
      {
        product: getCanonicalProduct("look-clutch-3"),
        label: "Woven Clutch",
        tag: "Bag",
      },
    ],
  },
  {
    id: "look-city-tailored",
    tag: "Look 04 · Office Wear",
    title: "Formal Office Look",
    occasion: "Office",
    description:
      "Smart tailored blazer layered over wide-leg charcoal formal trousers with a spacious leather laptop tote bag. Clean, crisp, and comfortable for all-day office wear.",
    editorialNotes:
      "A crisp and professional outfit for office presentations, daily meetings, and work travel. Breathable fabrics ensure comfort from morning meetings to evening team dinners.",
    stylingTips: [
      "Button the center button for a smart and clean silhouette.",
      "Pairs best with pointed-toe flats or comfortable block heels.",
      "Carry your work laptop and essentials easily in the spacious leather tote.",
    ],
    modelImage: "/images/hero-model-v2.jpg",
    images: ["/images/hero-model-v2.jpg", "/images/look-item-trousers.jpg"],
    modelAlt: "Model wearing relaxed linen blazer and pleated trousers",
    tags: ["office", "blazer", "tailored", "trousers", "workwear", "minimal"],
    items: [
      {
        product: getCanonicalProduct("prod-6"),
        label: "Tailored Blazer",
        tag: "Layer",
      },
      {
        product: getCanonicalProduct("prod-4"),
        label: "Wide Trousers",
        tag: "Bottom",
      },
      {
        product: getCanonicalProduct("prod-3"),
        label: "Leather Tote",
        tag: "Bag",
      },
    ],
  },
  {
    id: "look-summer-soiree",
    tag: "Look 05 · Festive & Wedding",
    title: "Festive Red Look",
    occasion: "Festive",
    description:
      "Flowy red wrap dress with a waist belt, paired with a delicate gold pendant necklace and small black bag. Beautiful for Diwali parties, family functions, and festive celebrations.",
    editorialNotes:
      "A bright festive outfit ideal for family functions, Diwali celebrations, Sangeet evenings, and festive get-togethers. The wrap cut flatters every body type comfortably.",
    stylingTips: [
      "Tie the belt neatly at your natural waist for a comfortable fit.",
      "Pair with metallic strap sandals or festive juttis.",
      "Add golden jhumkas or a statement cuff for celebration nights.",
    ],
    modelImage: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1000&q=85",
    images: [
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=1000&q=85",
      "https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?w=800&q=80",
    ],
    modelAlt: "Model wearing red wrap dress with cinched belt",
    tags: ["dress", "festive", "date night", "wrap", "vibrant"],
    items: [
      {
        product: getCanonicalProduct("prod-7"),
        label: "Wrap Dress",
        tag: "Dress",
      },
      {
        product: getCanonicalProduct("prod-9"),
        label: "Gold Pendant",
        tag: "Jewelry",
      },
      {
        product: getCanonicalProduct("look-bag-1"),
        label: "Leather Bag",
        tag: "Bag",
      },
    ],
  },
];

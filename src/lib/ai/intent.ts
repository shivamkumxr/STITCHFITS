import type { SupabaseClient } from "@supabase/supabase-js";
import { queryCatalogProducts } from "@/lib/catalog/repository";
import { getVtonProviderConfig } from "@/lib/vton/provider";
import { sanitizeAiReply } from "@/lib/ai/text-sanitizer";
import { formatPrice } from "@/lib/utils";
import type { Product } from "@/types";

export type AssistantIntent =
  | "greeting"
  | "product_search"
  | "category_search"
  | "size_help"
  | "product_recommendation"
  | "wedding_festive_styling"
  | "delivery_policy"
  | "return_policy"
  | "product_details"
  | "virtual_try_on"
  | "cart_assistance"
  | "order_tracking"
  | "general_question";

export interface ConversationTurnInput {
  role: "user" | "assistant";
  content: string;
}

export interface IntentClassification {
  intent: AssistantIntent;
  maxPriceInRupees?: number;
  gender?: "Women" | "Men" | "Unisex";
  occasion?: string;
  category?: string;
  color?: string;
  includeAccessories?: boolean;
  isFollowUp?: boolean;
  searchKeywords: string;
}

export const STITCHFITS_SIZE_CHART = [
  { size: "XS", chest: '32"', waist: '24"', hip: '34"', length: '24"' },
  { size: "S", chest: '34"', waist: '26"', hip: '36"', length: '25"' },
  { size: "M", chest: '36"', waist: '28"', hip: '38"', length: '25.5"' },
  { size: "L", chest: '38"', waist: '30"', hip: '40"', length: '26"' },
  { size: "XL", chest: '40"', waist: '32"', hip: '42"', length: '26.5"' },
  { size: "XXL", chest: '42"', waist: '34"', hip: '44"', length: '27"' },
] as const;

const CATEGORY_MAP: Array<[RegExp, string]> = [
  [/\bt[\s-]?shirts?|tees?\b/i, "T-Shirts"],
  [/\bsneakers?|loafers?|shoes?|footwear\b/i, "Footwear"],
  [/\bshirts?\b/i, "Shirts"],
  [/\btops?|corsets?|halter\b/i, "Tops"],
  [/\bdress(?:es)?\b/i, "Dresses"],
  [/\btrousers?|pants?|palazzos?\b/i, "Trousers"],
  [/\bskirts?\b/i, "Skirts"],
  [/\bsweaters?|knits?|polos?|cardigans?\b/i, "Sweaters"],
  [/\bblazers?|jackets?|overshirts?|outerwear\b/i, "Outerwear"],
  [/\bbags?|totes?|pendants?|earrings?|jewel(?:ry|lery)|accessories|scar(?:f|ves)|clutch\b/i, "Accessories"],
];

const COLOR_LIST = [
  "black",
  "white",
  "beige",
  "ivory",
  "charcoal",
  "navy",
  "olive",
  "brown",
  "red",
  "burgundy",
  "blue",
  "green",
  "cream",
  "tan",
  "gold",
  "sand",
];

function formatCategoryLabel(category: string): string {
  return category.toLowerCase();
}

function isAvailableCatalogProduct(product: Product): boolean {
  return product.is_available !== false && product.is_active !== false && (product.stock ?? 1) > 0;
}

function matchesRequestedGender(product: Product, gender?: "Women" | "Men" | "Unisex"): boolean {
  if (!gender) return true;
  const pGender = (product.gender || "").toLowerCase();
  const target = gender.toLowerCase();
  if (target === "unisex") return pGender === "unisex";
  if (target === "men") return pGender === "men";
  if (target === "women") return pGender === "women";
  return true;
}

function isClothingItem(product: Product): boolean {
  const cat = (product.category || "").toLowerCase();
  return cat !== "accessories" && cat !== "footwear";
}

function parseAttributes(rawMessage: string) {
  const msg = rawMessage.trim();
  const lower = msg.toLowerCase();

  let maxPriceInRupees: number | undefined;
  const priceMatch = lower.match(/(?:under|below|less than|within|budget|upto|₹|rs\.?)\s*([\d,]+)/i);
  if (priceMatch) {
    const num = Number(priceMatch[1].replace(/,/g, ""));
    if (Number.isFinite(num) && num > 0) maxPriceInRupees = num;
  }

  let gender: "Women" | "Men" | "Unisex" | undefined;
  if (/\b(women|womens|women's|female|ladies|her)\b/i.test(lower)) gender = "Women";
  else if (/\b(men|mens|men's|male|guy|him)\b/i.test(lower)) gender = "Men";
  else if (/\bunisex\b/i.test(lower)) gender = "Unisex";

  let category: string | undefined;
  for (const [pattern, mapped] of CATEGORY_MAP) {
    if (pattern.test(lower)) {
      category = mapped;
      break;
    }
  }

  let occasion: string | undefined;
  if (/\b(wedding|festive|diwali|sangeet|celebration|ethnic)\b/i.test(lower)) occasion = "Festive";
  else if (/\b(office|work|formal|interview|corporate)\b/i.test(lower)) occasion = "Office";
  else if (/\b(party|club|night out)\b/i.test(lower)) occasion = "Party";
  else if (/\b(date|dinner|evening)\b/i.test(lower)) occasion = "Date night";
  else if (/\b(travel|vacation|weekend)\b/i.test(lower)) occasion = "Travel";
  else if (/\b(casual|everyday|daily)\b/i.test(lower)) occasion = "Casual";

  const includeAccessories = /\b(accessories|jewelry|jewellery|bags?|totes?|clutch|scarf|pendant)\b/i.test(lower);
  const color = COLOR_LIST.find((c) => new RegExp(`\\b${c}\\b`, "i").test(lower));

  const searchKeywords = lower
    .replace(/(?:under|below|less than|within|budget|upto)\s*(?:₹|rs\.?)?\s*[\d,]+/gi, " ")
    .replace(/(?:₹|rs\.?)\s*[\d,]+/gi, " ")
    .replace(
      /\b(show|me|them|find|for|the|and|with|under|need|want|help|can|you|please|in|inr|rs|rupees|buy|get|look|looking|some|any|good|best|cheapest|display|list|available|catalogue|catalog|products?|items?|pieces?|things?|clothing|clothes|apparel|outfits?|wear|tell|more|about|details?|price|cost|recommend|suggest|balanced|stylish|nice)\b/gi,
      " "
    )
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    lower,
    maxPriceInRupees,
    gender,
    category,
    occasion,
    color,
    includeAccessories,
    searchKeywords,
  };
}

/**
 * Classifies ONE primary intent for a single user message.
 */
export function classifyCustomerIntent(rawMessage: string): IntentClassification {
  const {
    lower,
    maxPriceInRupees,
    gender,
    category,
    occasion,
    color,
    includeAccessories,
    searchKeywords,
  } = parseAttributes(rawMessage);

  // 1. Greeting
  if (/^(hi|hello|hey|good morning|good afternoon|good evening|namaste)[!.?\s]*$/i.test(lower)) {
    return { intent: "greeting", searchKeywords };
  }

  // 2. Policies & Order Tracking
  if (/\b(where is my order|track(?:ing)?(?: my)? order|order status|shipment|delivery status)\b/i.test(lower)) {
    return { intent: "order_tracking", searchKeywords };
  }

  if (/\b(delivery|shipping|dispatch|pincode|how long.*deliver|when will.*deliver|cod|cash on delivery)\b/i.test(lower)) {
    return { intent: "delivery_policy", searchKeywords };
  }

  if (/\b(return|refund|exchange|cancel(?:lation)?|damaged|wrong item)\b/i.test(lower)) {
    return { intent: "return_policy", searchKeywords };
  }

  if (/\b(cart|bag|checkout|add to bag|how to buy|payment)\b/i.test(lower)) {
    return { intent: "cart_assistance", searchKeywords };
  }

  // 3. Virtual Try-On (includes "Try Now")
  if (/\b(try[\s-]+on|try[\s-]+now|virtual[\s-]+try|vton|wear it on me|try\b.*\bvirtually|see it on my)\b/i.test(lower)) {
    return { intent: "virtual_try_on", category, gender, searchKeywords };
  }

  // 4. Size Help
  if (/\b(size|sizing|fit|chest|waist|hip|measure|measurements)\b/i.test(lower)) {
    return { intent: "size_help", category, gender, searchKeywords };
  }

  // 5. Wedding / Festive Styling
  if (/\b(wedding|festive|ethnic|sangeet|diwali)\b/i.test(lower)) {
    return {
      intent: "wedding_festive_styling",
      occasion: "Festive",
      category,
      gender,
      maxPriceInRupees,
      includeAccessories,
      searchKeywords,
    };
  }

  // 6. Product Details
  if (/\b(tell me about|product details|details of|details about|what is the price|fabric of|material of)\b/i.test(lower)) {
    return {
      intent: "product_details",
      category,
      gender,
      color,
      maxPriceInRupees,
      searchKeywords,
    };
  }

  // 7. Category Search (explicit clothing/accessory category)
  if (category) {
    return {
      intent: "category_search",
      category,
      gender,
      occasion,
      color,
      maxPriceInRupees,
      includeAccessories: category === "Accessories" || includeAccessories,
      searchKeywords,
    };
  }

  // 8. Product Search (color, budget, or specific search query)
  if (color || maxPriceInRupees !== undefined || /\b(find|search|show me|browse|looking for)\b/i.test(lower)) {
    return {
      intent: "product_search",
      maxPriceInRupees,
      gender,
      occasion,
      color,
      includeAccessories,
      searchKeywords,
    };
  }

  // 9. Product Recommendation / Styling
  if (/\b(recommend|suggest|pick|trending|popular|stylist|outfit|pair|style it)\b/i.test(lower)) {
    return {
      intent: "product_recommendation",
      occasion,
      gender,
      maxPriceInRupees,
      color,
      includeAccessories,
      searchKeywords,
    };
  }

  return {
    intent: "general_question",
    occasion,
    gender,
    maxPriceInRupees,
    color,
    includeAccessories,
    searchKeywords,
  };
}

function isPureFollowUpMessage(rawMessage: string, current: IntentClassification): boolean {
  const lower = rawMessage.trim().toLowerCase();
  if (/^(show me|show them|show|yes|yes please|please|go ahead|any|more|display them|which ones?)[!.?\s]*$/i.test(lower)) {
    return true;
  }
  // Short modifier-only turn like "Men", "Women", "Men please", "Black", "Under ₹3000"
  const tokenCount = lower.replace(/[^\w\s]/g, "").trim().split(/\s+/).filter(Boolean).length;
  const hasExplicitNewTopic =
    current.intent === "greeting" ||
    current.intent === "size_help" ||
    current.intent === "wedding_festive_styling" ||
    current.intent === "delivery_policy" ||
    current.intent === "return_policy" ||
    current.intent === "virtual_try_on" ||
    current.intent === "order_tracking" ||
    current.intent === "cart_assistance" ||
    current.intent === "product_details" ||
    current.intent === "category_search";

  if (!hasExplicitNewTopic && tokenCount <= 4 && (current.gender || current.color || current.maxPriceInRupees !== undefined)) {
    return true;
  }
  return false;
}

/**
 * Resolves follow-up messages ("show me", "Men", "under 3000") using only the
 * immediately preceding active shopping turn. Explicit new topics replace prior context.
 */
export function classifyCustomerIntentWithHistory(
  rawMessage: string,
  history?: ConversationTurnInput[]
): IntentClassification {
  const current = classifyCustomerIntent(rawMessage);
  if (!history || history.length === 0 || !isPureFollowUpMessage(rawMessage, current)) {
    return current;
  }

  const recentUserTurns = [...history]
    .filter((t) => t.role === "user" && t.content.trim().length > 0)
    .reverse();

  for (const prev of recentUserTurns) {
    const prevClassified = classifyCustomerIntent(prev.content);
    if (
      prevClassified.intent === "category_search" ||
      prevClassified.intent === "wedding_festive_styling" ||
      prevClassified.intent === "product_search" ||
      prevClassified.intent === "product_recommendation"
    ) {
      return {
        intent: prevClassified.intent,
        category: current.category ?? prevClassified.category,
        gender: current.gender ?? prevClassified.gender,
        occasion: current.occasion ?? prevClassified.occasion,
        color: current.color ?? prevClassified.color,
        maxPriceInRupees: current.maxPriceInRupees ?? prevClassified.maxPriceInRupees,
        includeAccessories: current.includeAccessories || prevClassified.includeAccessories,
        isFollowUp: true,
        searchKeywords: current.searchKeywords || prevClassified.searchKeywords,
      };
    }

    // Stop scanning once we hit any non-shopping standalone intent so old searches never bleed across topics
    if (
      prevClassified.intent !== "general_question" ||
      !isPureFollowUpMessage(prev.content, prevClassified)
    ) {
      break;
    }
  }

  return current;
}

export interface GroundedIntentResponse {
  handledDeterministically: boolean;
  intent: AssistantIntent;
  reply?: string;
  products: Product[];
}

export async function handleDeterministicIntent(options: {
  message: string;
  history?: ConversationTurnInput[];
  supabase?: SupabaseClient;
  userId?: string | null;
}): Promise<GroundedIntentResponse> {
  const classified = classifyCustomerIntentWithHistory(options.message, options.history);

  if (classified.intent === "greeting") {
    return {
      handledDeterministically: true,
      intent: "greeting",
      reply: "Hey! Welcome to STITCHFITS. What are you looking for today?",
      products: [],
    };
  }

  if (classified.intent === "delivery_policy") {
    const asksBothReturnAndDelivery = /\b(return|refund|exchange)\b/i.test(options.message);
    return {
      handledDeterministically: true,
      intent: "delivery_policy",
      reply: asksBothReturnAndDelivery
        ? "STITCHFITS dispatches orders within 24 to 48 hours (2 to 4 business days in metro cities, 4 to 7 days elsewhere; free shipping on ₹1,999+ and ₹99 below). Returns and exchanges are accepted within 7 calendar days of delivery for unworn items with original tags intact, or through the partner store's portal."
        : "STITCHFITS dispatches orders within 24 to 48 hours across 19,000+ pincodes in India. Delivery takes 2 to 4 business days in metro cities and 4 to 7 business days in other regions, with free standard shipping on orders of ₹1,999 or more (₹99 fee below ₹1,999).",
      products: [],
    };
  }

  if (classified.intent === "return_policy") {
    return {
      handledDeterministically: true,
      intent: "return_policy",
      reply:
        "STITCHFITS accepts returns and exchanges within 7 calendar days of delivery for unworn, unwashed items with original tags intact. Refunds are processed within 3 to 5 business days after quality check; partner-store purchases are returned directly through that partner store.",
      products: [],
    };
  }

  if (classified.intent === "cart_assistance") {
    return {
      handledDeterministically: true,
      intent: "cart_assistance",
      reply:
        "STITCHFITS connects you directly to verified partner stores (Ajio, Myntra, Amazon, and Flipkart) so there is no separate checkout here. Open any product and select a partner store button to buy directly.",
      products: [],
    };
  }

  if (classified.intent === "order_tracking") {
    if (!options.userId || !options.supabase) {
      return {
        handledDeterministically: true,
        intent: "order_tracking",
        reply:
          "I can help check your STITCHFITS account activity, though purchases made through partner links are tracked on Ajio, Myntra, Amazon, or Flipkart. Please sign in or share your order reference.",
        products: [],
      };
    }

    try {
      const { data: orders, error } = await options.supabase
        .from("orders")
        .select("id, status, amount, created_at")
        .eq("user_id", options.userId)
        .order("created_at", { ascending: false })
        .limit(3);

      if (!error && orders && orders.length > 0) {
        const latest = orders[0];
        return {
          handledDeterministically: true,
          intent: "order_tracking",
          reply: `Your most recent order (${String(latest.id).slice(0, 8)}) has status: ${latest.status}. For purchases completed on partner stores, track shipment updates directly in that store's account.`,
          products: [],
        };
      }
    } catch {
      // Orders table unavailable or empty
    }

    return {
      handledDeterministically: true,
      intent: "order_tracking",
      reply:
        "No internal checkout orders appear on your STITCHFITS account because STITCHFITS directs purchases to verified partner stores. Please check tracking inside your Ajio, Myntra, Amazon, or Flipkart account.",
      products: [],
    };
  }

  if (classified.intent === "virtual_try_on") {
    const vtonCfg = getVtonProviderConfig();
    if (!vtonCfg.configured) {
      return {
        handledDeterministically: true,
        intent: "virtual_try_on",
        reply:
          "AI Virtual Try-On is currently offline because the inference provider is not configured. Let me know if you want outfit or size help instead.",
        products: [],
      };
    }
    if (/\bhow does try now\b/i.test(options.message)) {
      return {
        handledDeterministically: true,
        intent: "virtual_try_on",
        reply:
          "Try Now uses FASHN VTON v1.5 to preview supported clothing on your photograph: choose any shirt, top, dress, jacket, or trouser piece, upload a clear full-body photo, and generate a virtual try-on preview before buying through partner stores.",
        products: [],
      };
    }
    return {
      handledDeterministically: true,
      intent: "virtual_try_on",
      reply:
        "Yes! Open any supported clothing product page or visit Try Now, upload a clear full-body photograph, and STITCHFITS will generate a try-on preview using FASHN VTON v1.5. Which garment would you like to try on?",
      products: [],
    };
  }

  if (classified.intent === "size_help") {
    const productQuery = classified.searchKeywords
      .replace(
        /\b(size|sizing|guide|fit|chart|what|should|choose|take|measure|measurements|chest|waist|hip|hips|length|my|your|usual|right|correct|recommend)\b/gi,
        " "
      )
      .replace(/\s+/g, " ")
      .trim();

    if (productQuery.length >= 3) {
      const { products } = await queryCatalogProducts({
        q: productQuery,
        category: classified.category,
        gender: classified.gender,
        limit: 2,
      });
      const available = products.filter(isAvailableCatalogProduct);
      if (available.length > 0) {
        const p = available[0];
        const sizeList = p.sizes.length > 0 ? p.sizes.join(", ") : "standard sizes";
        return {
          handledDeterministically: true,
          intent: "size_help",
          reply: sanitizeAiReply(
            `${p.title} is available in sizes ${sizeList}. Product-specific tape measurements are not listed per garment, so please use the STITCHFITS reference chart (XS 32" chest / 24" waist, S 34"/26", M 36"/28", L 38"/30", XL 40"/32", XXL 42"/34"). Share your chest or waist measurement if you want help picking a size.`
          ),
          products: [p],
        };
      }
    }

    return {
      handledDeterministically: true,
      intent: "size_help",
      reply:
        'STITCHFITS reference sizes run XS (32" chest / 24" waist), S (34"/26"), M (36"/28"), L (38"/30"), XL (40"/32"), and XXL (42"/34"). Product-specific garment measurements are unavailable until you select a specific piece; let me know which product you are considering or your chest and waist measurements.',
      products: [],
    };
  }

  if (classified.intent === "product_details") {
    const q = classified.searchKeywords;
    if (q && q.length >= 3) {
      const { products } = await queryCatalogProducts({
        q,
        category: classified.category,
        gender: classified.gender,
        limit: 3,
      });
      const matched = products.filter(
        (p) => isAvailableCatalogProduct(p) && matchesRequestedGender(p, classified.gender)
      );
      if (matched.length > 0) {
        const item = matched[0];
        return {
          handledDeterministically: true,
          intent: "product_details",
          reply: sanitizeAiReply(
            `${item.title} by ${item.brand || "STITCHFITS"} is priced at ${formatPrice(item.price)}, available in sizes ${item.sizes.join(", ")} and colors ${item.colors.join(", ")}. ${item.description || ""}`
          ),
          products: [item],
        };
      }
    }
    return {
      handledDeterministically: true,
      intent: "product_details",
      reply: "Which product would you like details on? Share its name or category and I will pull its exact price, sizes, and fabric notes.",
      products: [],
    };
  }

  if (classified.intent === "wedding_festive_styling") {
    const { products } = await queryCatalogProducts({
      occasion: "Festive",
      gender: classified.gender,
      maxPriceInRupees: classified.maxPriceInRupees,
      limit: 10,
    });

    const filtered = products
      .filter((p) => {
        if (!isAvailableCatalogProduct(p)) return false;
        if (!matchesRequestedGender(p, classified.gender)) return false;
        if (!classified.includeAccessories && !isClothingItem(p)) return false;
        if (classified.category && (p.category || "").toLowerCase() !== classified.category.toLowerCase()) {
          return false;
        }
        return true;
      })
      .slice(0, 4);

    if (filtered.length > 0) {
      if (!classified.gender) {
        return {
          handledDeterministically: true,
          intent: "wedding_festive_styling",
          reply:
            "Here are the wedding and festive clothing pieces available in STITCHFITS right now. Would you like me to narrow this down to men's or women's outfits?",
          products: filtered,
        };
      }
      const gLabel = classified.gender === "Men" ? "men's" : classified.gender === "Women" ? "women's" : "unisex";
      return {
        handledDeterministically: true,
        intent: "wedding_festive_styling",
        reply: `Here are the ${gLabel} wedding and festive clothing pieces available in our catalogue.`,
        products: filtered,
      };
    }

    const genderLabel = classified.gender ? `${classified.gender.toLowerCase()}'s ` : "";
    return {
      handledDeterministically: true,
      intent: "wedding_festive_styling",
      reply: `We currently don't have ${genderLabel}wedding or festive clothing available in our catalogue. Let me know if you want to explore casual or office outfits instead.`,
      products: [],
    };
  }

  if (classified.intent === "category_search" && classified.category) {
    const { products } = await queryCatalogProducts({
      category: classified.category,
      gender: classified.gender,
      occasion: classified.occasion,
      color: classified.color,
      maxPriceInRupees: classified.maxPriceInRupees,
      sort: "popularity",
      limit: 12,
    });

    const strictMatches = products
      .filter((p) => {
        if (!isAvailableCatalogProduct(p)) return false;
        if ((p.category || "").toLowerCase() !== classified.category!.toLowerCase()) return false;
        if (!matchesRequestedGender(p, classified.gender)) return false;
        return true;
      })
      .slice(0, 6);

    const genderPrefix = classified.gender ? `${classified.gender.toLowerCase()}'s ` : "";
    const colorPrefix = classified.color ? `${classified.color} ` : "";
    const categoryText = formatCategoryLabel(classified.category);

    if (strictMatches.length === 0) {
      let alternativeNote = "";
      if (classified.gender) {
        const { products: altPool } = await queryCatalogProducts({
          gender: classified.gender,
          limit: 6,
        });
        const altValid = altPool.filter(
          (p) => isAvailableCatalogProduct(p) && matchesRequestedGender(p, classified.gender) && isClothingItem(p)
        );
        if (altValid.length > 0) {
          alternativeNote = ` I can show you other ${classified.gender.toLowerCase()}'s clothing available in STITCHFITS.`;
        }
      }
      return {
        handledDeterministically: true,
        intent: "category_search",
        reply: `We currently don't have ${genderPrefix}${colorPrefix}${categoryText} available in our catalogue.${alternativeNote}`,
        products: [],
      };
    }

    const priceNote = classified.maxPriceInRupees
      ? ` under ₹${classified.maxPriceInRupees.toLocaleString("en-IN")}`
      : "";
    return {
      handledDeterministically: true,
      intent: "category_search",
      reply: `Here are the ${genderPrefix}${colorPrefix}${categoryText}${priceNote} available in STITCHFITS.`,
      products: strictMatches,
    };
  }

  if (classified.intent === "product_search" && (classified.color || classified.maxPriceInRupees !== undefined || classified.gender || classified.searchKeywords)) {
    const { products } = await queryCatalogProducts({
      q: classified.searchKeywords || undefined,
      gender: classified.gender,
      occasion: classified.occasion,
      color: classified.color,
      maxPriceInRupees: classified.maxPriceInRupees,
      sort: "popularity",
      limit: 16,
    });

    const strictMatches = products
      .filter((p) => {
        if (!isAvailableCatalogProduct(p)) return false;
        if (!matchesRequestedGender(p, classified.gender)) return false;
        if (!classified.includeAccessories && !isClothingItem(p) && !classified.searchKeywords) {
          return false;
        }
        return true;
      })
      .slice(0, 6);

    if (strictMatches.length === 0) {
      const genderPrefix = classified.gender ? `${classified.gender.toLowerCase()}'s ` : "";
      const priceNote = classified.maxPriceInRupees
        ? ` under ₹${classified.maxPriceInRupees.toLocaleString("en-IN")}`
        : "";
      const topic = classified.searchKeywords || "matching clothing";
      return {
        handledDeterministically: true,
        intent: "product_search",
        reply: `We currently don't have ${genderPrefix}${topic}${priceNote} available in our catalogue. Would you like to check another category or budget?`,
        products: [],
      };
    }

    if (classified.isFollowUp || classified.maxPriceInRupees !== undefined || classified.color) {
      return {
        handledDeterministically: true,
        intent: "product_search",
        reply: sanitizeAiReply(
          `Here are the matching pieces from our catalogue: ${strictMatches
            .map((p) => `${p.title} (${formatPrice(p.price)})`)
            .join(", ")}.`
        ),
        products: strictMatches,
      };
    }
  }

  return {
    handledDeterministically: false,
    intent: classified.intent,
    products: [],
  };
}

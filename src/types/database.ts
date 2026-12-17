export type Role = "user" | "admin";
export type Tier = "free" | "pro";

export type EventType =
  | "view"
  | "cart"
  | "wishlist"
  | "affiliate_click"
  | "try_on"
  | "purchase"
  | "search_click";

export type TryOnStatus = "pending" | "processing" | "completed" | "failed";

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: Role;
  tier: Tier;
  razorpay_customer_id: string | null;
  razorpay_subscription_id: string | null;
  subscription_status: string;
  current_period_end: string | null;
  created_at: string;
  updated_at: string;
}

export type PlatformType = "ajio" | "myntra" | "amazon" | "flipkart";

export interface PlatformAffiliateEntry {
  platform: PlatformType;
  affiliateUrl: string;
}

export interface Product {
  id: string;
  slug?: string | null;
  title: string;
  description: string | null;
  brand: string | null;
  gender: string | null;
  category: string | null;
  subcategory: string | null;
  occasion: string | null;
  colors: string[];
  sizes: string[];
  tags: string[];
  price: number; // in paise
  mrp: number | null; // in paise
  stock: number;
  is_available: boolean;
  is_active?: boolean;
  is_affiliate: boolean;
  affiliate_link: string | null;
  image_urls: string[];
  image_public_ids?: string[];
  images?: string[];
  platforms?: PlatformAffiliateEntry[];
  availablePlatforms?: PlatformAffiliateEntry[];
  thumbnail_url: string | null;
  popularity_score: number;
  created_at: string;
  updated_at: string;
  rank?: number;
}

export interface ProductEvent {
  id: string;
  user_id: string | null;
  session_id: string | null;
  product_id: string;
  event_type: EventType;
  created_at: string;
}

export interface TryOnJob {
  id: string;
  user_id: string;
  product_id: string | null;
  status: TryOnStatus;
  priority: number;
  input_image_url: string;
  garment_image_url?: string | null;
  result_image_url: string | null;
  input_public_id?: string | null;
  result_public_id?: string | null;
  provider_name?: string | null;
  provider_job_id?: string | null;
  error_message: string | null;
  created_at: string;
  updated_at: string;
}

export interface WishlistItem {
  id: string;
  user_id: string;
  product_id: string;
  created_at: string;
  product?: Product;
}

export interface UserPreferences {
  user_id: string;
  gender: "Women" | "Men" | "Unisex" | null;
  preferred_sizes: string[];
  preferred_occasions: string[];
  style_preferences: string[];
  budget_max: number | null;
  created_at: string;
  updated_at: string;
}

export interface StylistSession {
  id: string;
  user_id: string;
  title: string;
  context: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface StylistMessage {
  id: string;
  session_id: string;
  user_id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  tool_calls: Array<Record<string, unknown>>;
  product_ids: string[];
  created_at: string;
}

export interface AiUsageLog {
  id: string;
  user_id: string | null;
  endpoint: string;
  model: string;
  status: "success" | "fallback" | "error" | "rate_limited";
  latency_ms: number | null;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface Order {
  id: string;
  user_id: string | null;
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  amount: number; // in paise
  currency: string;
  status: string;
  idempotency_key: string | null;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  user_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_order_id: string | null;
  razorpay_subscription_id: string | null;
  amount: number;
  currency: string;
  status: string;
  raw_event: Record<string, unknown>;
  created_at: string;
}

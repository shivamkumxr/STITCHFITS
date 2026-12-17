export * from "./database";

export interface CartItem {
  productId: string;
  size: string;
  quantity: number;
  product?: import("./database").Product;
}

export interface AiSearchFilters {
  query?: string;
  category?: string;
  subcategory?: string;
  gender?: string;
  colors?: string[];
  sizes?: string[];
  occasion?: string;
  minPriceInRupees?: number;
  maxPriceInRupees?: number;
  sort?: "relevance" | "newest" | "price_asc" | "price_desc";
}

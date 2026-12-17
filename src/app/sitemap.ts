import { MetadataRoute } from "next";
import { ALL_SAMPLE_PRODUCTS } from "@/lib/data/sample-products";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

  const staticPages = [
    "",
    "/search",
    "/try-on",
    "/cart",
    "/login",
    "/signup",
    "/legal/terms",
    "/legal/privacy",
    "/legal/refunds",
    "/legal/shipping",
  ].map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: "daily" as const,
    priority: route === "" ? 1 : 0.8,
  }));

  const productPages = ALL_SAMPLE_PRODUCTS.map((prod) => ({
    url: `${siteUrl}/product/${prod.id}`,
    lastModified: new Date(),
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

  return [...staticPages, ...productPages];
}

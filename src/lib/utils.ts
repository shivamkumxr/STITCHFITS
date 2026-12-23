import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value?: string | null): boolean {
  return Boolean(value && UUID_REGEX.test(value));
}

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Trims an environment variable value and strips surrounding single/double quotes.
 */
export function cleanEnv(value?: string): string {
  return (value?.trim() || "").replace(/^["']|["']$/g, "").trim();
}

/**
 * Detects Next.js App Router NEXT_REDIRECT control-flow errors thrown by redirect().
 */
export function isNextRedirectError(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string" &&
    (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

/**
 * Formats price in paise to INR currency string.
 * Example: 249000 -> "₹2,490"
 */
export function formatPrice(priceInPaise: number): string {
  const rupees = Math.round(priceInPaise / 100);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}

/**
 * Calculates percentage discount between MRP and selling price.
 */
export function calculateDiscount(priceInPaise: number, mrpInPaise?: number | null): number | null {
  if (!mrpInPaise || mrpInPaise <= priceInPaise) return null;
  const discount = Math.round(((mrpInPaise - priceInPaise) / mrpInPaise) * 100);
  return discount > 0 ? discount : null;
}

/**
 * Validates that an external/affiliate link only uses safe http/https schemes.
 */
export function getSafeExternalUrl(url?: string | null): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

/**
 * Validates that an internal redirect target URL is safe and relative.
 * Rejects external hosts, protocol-relative (//) URLs, and backslashes (\).
 */
export function getSafeRedirectUrl(next?: string | null, fallback = "/"): string {
  if (!next) return fallback;
  const trimmed = next.trim();
  if (!trimmed) return fallback;
  try {
    const dummyBase = "http://localhost";
    const parsed = new URL(trimmed, dummyBase);
    if (
      parsed.origin !== dummyBase ||
      trimmed.includes("\\") ||
      trimmed.startsWith("//") ||
      parsed.pathname.startsWith("//")
    ) {
      return fallback;
    }
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

import { cleanEnv } from "@/lib/utils";

export function isBlockedPrivateHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!normalized) return true;

  if (
    normalized === "localhost" ||
    normalized === "127.0.0.1" ||
    normalized === "::1" ||
    normalized === "0.0.0.0" ||
    normalized === "::" ||
    normalized.endsWith(".local") ||
    normalized.endsWith(".internal") ||
    normalized.endsWith(".localhost")
  ) {
    return true;
  }

  // Block decimal/hex/octal single-integer or short-form IPv4 literals (e.g. 2130706433, 0x7f000001)
  if (/^(0x[0-9a-f]+|\d+)$/i.test(normalized)) {
    return true;
  }

  // IPv4 private, loopback, link-local, CGNAT, and metadata ranges
  const ipv4Match = normalized.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      a >= 224
    ) {
      return true;
    }
  }

  // IPv6 loopback, mapped IPv4, link-local, and unique-local addresses
  if (normalized.includes(":")) {
    if (
      normalized.startsWith("::ffff:") ||
      normalized.startsWith("fe80:") ||
      normalized.startsWith("fc") ||
      normalized.startsWith("fd") ||
      normalized.startsWith("ff")
    ) {
      return true;
    }
  }

  return false;
}

function hasUnsafePathSequence(rawPathname: string): boolean {
  const lower = rawPathname.toLowerCase();
  if (
    rawPathname.includes("\\") ||
    rawPathname.includes("..") ||
    rawPathname.includes("//") ||
    lower.includes("%2e") ||
    lower.includes("%2f") ||
    lower.includes("%5c")
  ) {
    return true;
  }
  try {
    const decoded = decodeURIComponent(rawPathname);
    if (decoded.includes("..") || decoded.includes("\\") || decoded.includes("//")) {
      return true;
    }
  } catch {
    return true;
  }
  return false;
}

function parseStrictHttpsUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  if (parsed.username || parsed.password) return null;
  if (parsed.port && parsed.port !== "443") return null;
  if (isBlockedPrivateHost(parsed.hostname)) return null;
  if (hasUnsafePathSequence(parsed.pathname)) return null;

  return parsed;
}

function getConfiguredSupabaseHost(): string | null {
  const raw = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  if (!raw || raw.toLowerCase().includes("placeholder")) return null;
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return null;
  }
}

function getConfiguredCloudinaryCloudName(): string | null {
  const raw = cleanEnv(process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME);
  if (!raw || raw.toLowerCase().includes("placeholder")) return null;
  return /^[a-z0-9_-]+$/i.test(raw) ? raw.toLowerCase() : null;
}

function escapePathSegment(value: string): boolean {
  return /^[A-Za-z0-9._-]+$/.test(value) && !value.includes("..");
}

/**
 * Strictly validates a client-supplied user photograph URL against the exact
 * configured storage host and authenticated user's path prefix.
 * Never accepts arbitrary external hosts or wildcard *.supabase.co URLs.
 */
export function validateTrustedUserInputImageUrl(
  rawUrl: string,
  userId: string
): { ok: true; url: string } | { ok: false; error: string } {
  if (!escapePathSegment(userId)) {
    return { ok: false, error: "Invalid user storage scope." };
  }

  const parsed = parseStrictHttpsUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      error: "inputImageUrl must use a trusted HTTPS storage URL without credentials or custom ports.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  // 1. Exact configured Cloudinary cloud + image resource + user's private upload folder
  const cloudName = getConfiguredCloudinaryCloudName();
  if (cloudName && host === "res.cloudinary.com") {
    const cloudPrefix = `/${cloudName}/image/`;
    const userFolderMarker = `/stitchfits/user-uploads/${userId}/`;
    if (
      pathname.toLowerCase().startsWith(cloudPrefix) &&
      (pathname.toLowerCase().startsWith(`${cloudPrefix}upload/`) ||
        pathname.toLowerCase().startsWith(`${cloudPrefix}authenticated/`)) &&
      pathname.includes(userFolderMarker)
    ) {
      return { ok: true, url: parsed.toString() };
    }
  }

  // 2. Exact configured Supabase project host + signed try-on-images bucket + user's folder
  const supabaseHost = getConfiguredSupabaseHost();
  if (supabaseHost && host === supabaseHost) {
    const expectedPrefix = `/storage/v1/object/sign/try-on-images/${userId}/`;
    if (pathname.startsWith(expectedPrefix)) {
      return { ok: true, url: parsed.toString() };
    }
  }

  return {
    ok: false,
    error: "Untrusted inputImageUrl origin or path. Please upload your photo directly through STITCHFITS.",
  };
}

/**
 * Strictly validates a remote garment or server-side image URL before fetching
 * binary data in the VTON provider. Allows only exact configured storage origins,
 * configured Cloudinary cloud, and images.unsplash.com.
 */
export function validateTrustedVtonFetchUrl(
  rawUrl: string
): { ok: true; url: string } | { ok: false; error: string } {
  const parsed = parseStrictHttpsUrl(rawUrl);
  if (!parsed) {
    return {
      ok: false,
      error: "Image URL must use a trusted HTTPS origin without credentials or custom ports.",
    };
  }

  const host = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  if (host === "images.unsplash.com" && pathname.startsWith("/photo-")) {
    return { ok: true, url: parsed.toString() };
  }

  const cloudName = getConfiguredCloudinaryCloudName();
  if (cloudName && host === "res.cloudinary.com") {
    if (pathname.toLowerCase().startsWith(`/${cloudName}/image/`)) {
      return { ok: true, url: parsed.toString() };
    }
  }

  const supabaseHost = getConfiguredSupabaseHost();
  if (supabaseHost && host === supabaseHost) {
    if (
      pathname.startsWith("/storage/v1/object/public/") ||
      pathname.startsWith("/storage/v1/object/sign/")
    ) {
      return { ok: true, url: parsed.toString() };
    }
  }

  return {
    ok: false,
    error: "Disallowed image host or path for Virtual Try-On.",
  };
}

export function isValidUserUploadPublicId(publicId: string, userId: string): boolean {
  if (!escapePathSegment(userId)) return false;
  if (hasUnsafePathSequence(publicId)) return false;
  const expectedPrefix = `stitchfits/user-uploads/${userId}/`;
  if (!publicId.startsWith(expectedPrefix)) return false;
  const remainder = publicId.slice(expectedPrefix.length);
  return remainder.length > 0 && /^[A-Za-z0-9._-]+$/.test(remainder);
}

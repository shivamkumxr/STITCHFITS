function parseHttpOrigin(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().replace(/^["']|["']$/g, "").replace(/\/+$/, "");
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "localhost" || lower === "127.0.0.1";
}

function parseCandidateHostOrigin(hostHeader: string | null, protoHeader: string | null): string | null {
  if (!hostHeader) return null;
  const trimmedHost = hostHeader.trim().split(",")[0]?.trim();
  if (!trimmedHost || !/^[A-Za-z0-9._:-]+$/.test(trimmedHost)) return null;

  const rawProto = protoHeader?.trim().split(",")[0]?.trim().toLowerCase();
  const hostnameOnly = trimmedHost.split(":")[0]?.toLowerCase() || "";
  const proto =
    rawProto === "http" || rawProto === "https"
      ? rawProto
      : isLoopbackHost(hostnameOnly)
        ? "http"
        : "https";

  return parseHttpOrigin(`${proto}://${trimmedHost}`);
}

export function getAllowedAuthOrigins(): Set<string> {
  const allowed = new Set<string>();
  const configured = parseHttpOrigin(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000";
  allowed.add(configured);

  // Allow Vercel's platform-provided deployment URL (server env var, NOT a request header)
  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl && /^[A-Za-z0-9.-]+$/.test(vercelUrl)) {
    const vercelOrigin = parseHttpOrigin(`https://${vercelUrl}`);
    if (vercelOrigin) allowed.add(vercelOrigin);
  }

  return allowed;
}

/**
 * Resolves a trusted origin for authentication redirects and callbacks.
 * - Never trusts spoofable Origin / X-Forwarded-Host / Host headers for arbitrary domains.
 * - In production, only exact configured NEXT_PUBLIC_SITE_URL (or platform VERCEL_URL) is allowed.
 * - In development/test, loopback hosts (localhost / 127.0.0.1) are also allowed for local testing.
 */
export function resolveSafeAuthOrigin(input: {
  originHeader?: string | null;
  forwardedHost?: string | null;
  hostHeader?: string | null;
  forwardedProto?: string | null;
  fallbackUrl?: string | null;
}): string {
  const configuredOrigin =
    parseHttpOrigin(process.env.NEXT_PUBLIC_SITE_URL) || "http://localhost:3000";
  const allowed = getAllowedAuthOrigins();
  const isProd = process.env.NODE_ENV === "production";

  const candidates = [
    parseHttpOrigin(input.originHeader),
    parseCandidateHostOrigin(input.forwardedHost ?? null, input.forwardedProto ?? null),
    parseCandidateHostOrigin(input.hostHeader ?? null, input.forwardedProto ?? null),
    parseHttpOrigin(input.fallbackUrl),
  ].filter((c): c is string => Boolean(c));

  for (const candidate of candidates) {
    if (allowed.has(candidate)) {
      return candidate;
    }
    if (!isProd) {
      try {
        if (isLoopbackHost(new URL(candidate).hostname)) {
          return candidate;
        }
      } catch {
        // Ignore invalid candidate
      }
    }
  }

  return configuredOrigin;
}

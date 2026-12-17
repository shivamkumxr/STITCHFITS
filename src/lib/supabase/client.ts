import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const isMissingOrPlaceholder =
    !supabaseUrl ||
    !supabaseKey ||
    supabaseUrl.includes("placeholder.supabase.co") ||
    supabaseKey === "placeholder-anon-key";

  if (
    isMissingOrPlaceholder &&
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build"
  ) {
    throw new Error("Supabase public client environment variables are not configured.");
  }

  return createBrowserClient(
    supabaseUrl || "https://placeholder.supabase.co",
    supabaseKey || "placeholder-anon-key"
  );
}

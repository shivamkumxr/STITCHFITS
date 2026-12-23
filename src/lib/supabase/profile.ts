import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Safely ensures a basic profile row exists in `public.profiles` for an authenticated user
 * when the table is migrated. Never escalates privileges (role always defaults to 'user')
 * and never throws if migrations have not yet been applied remotely.
 */
export async function ensureUserProfile(user: User): Promise<void> {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (
      !supabaseUrl ||
      !serviceKey ||
      supabaseUrl.includes("placeholder") ||
      serviceKey.includes("placeholder")
    ) {
      return;
    }

    const admin = createAdminClient();
    const fullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : typeof user.user_metadata?.name === "string"
        ? user.user_metadata.name.trim()
        : "";
    const avatarUrl =
      typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url.trim()
        : typeof user.user_metadata?.picture === "string"
        ? user.user_metadata.picture.trim()
        : "";

    // Race-free upsert avoids duplicate profiles under concurrent OAuth callbacks
    const { error } = await admin.from("profiles").upsert(
      {
        id: user.id,
        email: user.email ?? null,
        full_name: fullName,
        avatar_url: avatarUrl,
        role: "user",
      },
      { onConflict: "id", ignoreDuplicates: true }
    );
    if (error && error.code !== "PGRST205") {
      console.warn("[auth] Profile upsert skipped:", {
        code: error.code ?? null,
      });
    }
  } catch (err) {
    const safeMsg = (err instanceof Error ? err.message : "unknown")
      .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL_REDACTED]")
      .slice(0, 160);
    console.warn("[auth] Non-blocking profile sync skipped:", { message: safeMsg });
  }
}

/**
 * Safely queries the user's profile role without throwing when `profiles`
 * table or row is absent.
 */
export async function getUserRoleSafe(
  supabase: SupabaseClient,
  userId: string
): Promise<string | null> {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", userId)
      .maybeSingle();
    if (error || !data) return null;
    return typeof data.role === "string" ? data.role : null;
  } catch {
    return null;
  }
}

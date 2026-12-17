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
    const { data: existing, error: selectError } = await admin
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    // Missing table (PGRST205) or existing profile: exit cleanly without blocking auth
    if (selectError || existing) {
      return;
    }

    const fullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name.trim()
        : "";
    const avatarUrl =
      typeof user.user_metadata?.avatar_url === "string"
        ? user.user_metadata.avatar_url.trim()
        : "";

    await admin.from("profiles").insert({
      id: user.id,
      email: user.email ?? null,
      full_name: fullName,
      avatar_url: avatarUrl,
      role: "user",
    });
  } catch (err) {
    console.warn(
      "[auth] Non-blocking profile sync skipped:",
      err instanceof Error ? err.message : "unknown error"
    );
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

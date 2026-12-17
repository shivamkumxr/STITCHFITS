import Link from "next/link";
import { redirect } from "next/navigation";
import { User, Sparkles, Camera, Shield, LogOut, ArrowRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { logout } from "@/server/actions/auth";
import { VTON_LIMITS } from "@/lib/constants";
import { normalizeProductRow } from "@/lib/catalog/repository";
import { AccountDashboardClient } from "@/components/account/AccountDashboardClient";
import { getUserDailyVtonQuota, listUserTryOnHistory } from "@/lib/vton/quota";
import type { TryOnJob, UserPreferences } from "@/types";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login?next=/account");
  }

  const [
    { data: profile },
    quotaSnapshot,
    { data: preferences },
    { data: wishlistRows },
    tryOnHistory,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, email, role, tier, created_at")
      .eq("id", user.id)
      .maybeSingle(),
    getUserDailyVtonQuota(supabase, user.id),
    supabase
      .from("user_preferences")
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("wishlists")
      .select("id, product_id, created_at, products(*)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    listUserTryOnHistory(supabase, user.id, 12),
  ]);

  const tier = profile?.tier === "pro" || quotaSnapshot.tier === "pro" ? "pro" : "free";
  const dailyLimit = quotaSnapshot.dailyLimit || (tier === "pro" ? VTON_LIMITS.PRO : VTON_LIMITS.FREE);
  const usedCount = quotaSnapshot.usedToday;
  const tryOnRows = tryOnHistory;
  const displayName =
    profile?.full_name?.trim() ||
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name : "") ||
    "StitchFits Member";
  const displayEmail = profile?.email || user.email || "";
  const isAdmin = profile?.role === "admin";

  const initialWishlist = (wishlistRows || []).map((row) => ({
    id: String(row.id),
    product_id: String(row.product_id),
    product: row.products
      ? normalizeProductRow(row.products as unknown as Record<string, unknown>)
      : undefined,
  }));

  return (
    <div className="site-container py-10 sm:py-16 max-w-4xl space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E8E4DD]">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#F4F2EE] border border-[#E8E4DD] flex items-center justify-center text-[#141414]">
            <User className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-normal tracking-tight text-[#141414]">
              {displayName}
            </h1>
            <p className="text-xs text-[#736D66] mt-0.5">{displayEmail}</p>
          </div>
        </div>

        <form action={logout}>
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#E8E4DD] bg-white hover:border-[#141414] text-xs font-medium text-[#141414] transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </form>
      </div>

      {/* Membership & Try-On Usage */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-6">
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#736D66] font-medium block">
            Membership Tier
          </span>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-lg font-medium text-[#141414] capitalize">{tier} Plan</p>
            {isAdmin && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141414] text-white text-[11px] font-medium hover:bg-[#2A2A2A] transition-colors"
              >
                <Shield className="w-3 h-3" />
                Admin Console
              </Link>
            )}
          </div>
          <p className="mt-2 text-xs text-[#736D66] leading-relaxed">
            Access personalized AI styling, curated multi-piece outfits, and virtual try-on credits.
          </p>
        </div>

        <div className="bg-white border border-[#E8E4DD] rounded-2xl p-6">
          <span className="text-[10px] uppercase tracking-[0.2em] text-[#736D66] font-medium block">
            Daily Try-On Credits
          </span>
          <p className="mt-2 text-lg font-medium text-[#141414] font-mono">
            {usedCount} / {dailyLimit} used today
          </p>
          <p className="mt-2 text-xs text-[#736D66] leading-relaxed">
            Credits reset daily at midnight.{" "}
            <Link href="/try-on" className="text-[#141414] underline underline-offset-2">
              Open Try Now studio
            </Link>
          </p>
        </div>
      </div>

      {/* Quick Styling Shortcuts */}
      <div className="flex flex-wrap gap-3">
        <Link
          href="/stylist"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#141414] hover:bg-[#2A2A2A] text-white text-xs font-medium transition-colors"
        >
          <Sparkles className="w-3.5 h-3.5" />
          AI Stylist
        </Link>
        <Link
          href="/looks"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E8E4DD] bg-white hover:border-[#141414] text-[#141414] text-xs font-medium transition-colors"
        >
          Explore Outfits
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
        <Link
          href="/try-on"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E8E4DD] bg-white hover:border-[#141414] text-[#141414] text-xs font-medium transition-colors"
        >
          <Camera className="w-3.5 h-3.5" />
          Try Now
        </Link>
      </div>

      <AccountDashboardClient
        initialFullName={displayName}
        initialPreferences={(preferences as UserPreferences | null) || null}
        initialWishlist={initialWishlist}
        initialTryOnJobs={(tryOnRows as TryOnJob[] | null) || []}
      />
    </div>
  );
}

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ensureUserProfile } from "@/lib/supabase/profile";

export const dynamic = "force-dynamic";

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(120),
  gender: z.enum(["Women", "Men", "Unisex"]).nullable().optional(),
  preferredSizes: z.array(z.string().trim().max(20)).max(10).optional(),
  preferredOccasions: z.array(z.string().trim().max(30)).max(10).optional(),
  stylePreferences: z.array(z.string().trim().max(30)).max(10).optional(),
  budgetMax: z.number().int().positive().max(1_000_000).nullable().optional(),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const [{ data: profile }, { data: preferences }] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, avatar_url, role, tier, created_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("user_preferences")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    return NextResponse.json({ profile, preferences });
  } catch (err) {
    console.error("Profile GET error:", err);
    return NextResponse.json({ error: "Failed to fetch profile" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parsed = profileUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid profile data", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { fullName, gender, preferredSizes, preferredOccasions, stylePreferences, budgetMax } =
      parsed.data;

    await ensureUserProfile(user);

    const { error: profileErr } = await supabase
      .from("profiles")
      .update({ full_name: fullName })
      .eq("id", user.id);

    if (profileErr) {
      return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
    }

    const { error: prefErr } = await supabase.from("user_preferences").upsert(
      {
        user_id: user.id,
        gender: gender ?? null,
        preferred_sizes: preferredSizes ?? [],
        preferred_occasions: preferredOccasions ?? [],
        style_preferences: stylePreferences ?? [],
        budget_max: budgetMax ?? null,
      },
      { onConflict: "user_id" }
    );

    if (prefErr) {
      console.warn("User preferences update warning:", prefErr.message);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Profile PATCH error:", err);
    return NextResponse.json({ error: "Failed to update profile" }, { status: 500 });
  }
}

import { NextResponse } from "next/server";
import { listCuratedLooks } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const looks = await listCuratedLooks();
    return NextResponse.json(
      { looks },
      {
        headers: {
          "Cache-Control": "public, s-maxage=120, stale-while-revalidate=600",
        },
      }
    );
  } catch (err) {
    console.error("Looks API error:", err);
    return NextResponse.json({ error: "Failed to load looks" }, { status: 500 });
  }
}

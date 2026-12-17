import { NextResponse } from "next/server";
import { listCuratedLooks } from "@/lib/catalog/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const looks = await listCuratedLooks();
    return NextResponse.json({ looks });
  } catch (err) {
    console.error("Looks API error:", err);
    return NextResponse.json({ error: "Failed to load looks" }, { status: 500 });
  }
}

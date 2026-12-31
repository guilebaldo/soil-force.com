import { NextResponse } from "next/server";
import { getAppSettings } from "@/lib/db";

/** Public booking settings (no fabricated prices). */
export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json({
      fullTrailerPriceCents: settings.full_trailer_price_cents,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
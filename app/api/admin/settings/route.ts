import { NextRequest, NextResponse } from "next/server";
import { getAppSettings, setFullTrailerPriceCents } from "@/lib/db";

export async function GET() {
  try {
    const settings = await getAppSettings();
    return NextResponse.json({ settings });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  let body: { fullTrailerPriceUsd?: number | string | null };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (!("fullTrailerPriceUsd" in body)) {
    return NextResponse.json({ error: "fullTrailerPriceUsd required" }, { status: 400 });
  }

  const raw = body.fullTrailerPriceUsd;
  let cents: number | null;
  if (raw == null || (typeof raw === "string" && raw.trim() === "")) {
    cents = null;
  } else {
    const n = Number(raw);
    if (Number.isNaN(n) || n < 0) {
      return NextResponse.json({ error: "Invalid price" }, { status: 400 });
    }
    cents = Math.round(n * 100);
  }

  try {
    const settings = await setFullTrailerPriceCents(cents);
    return NextResponse.json({ settings });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
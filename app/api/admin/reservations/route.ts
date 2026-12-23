import { NextRequest, NextResponse } from "next/server";
import { listReservations, markHired } from "@/lib/db";
import { VISIT_DEPOSIT_CENTS } from "@/lib/config";

export async function GET() {
  try {
    const reservations = await listReservations();
    return NextResponse.json({ reservations });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  let body: { id?: string; hired?: boolean; jobPriceUsd?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { id, hired, jobPriceUsd } = body;
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  if (hired) {
    if (jobPriceUsd == null || Number.isNaN(Number(jobPriceUsd)) || Number(jobPriceUsd) < 0) {
      return NextResponse.json(
        { error: "jobPriceUsd is required when marking hired" },
        { status: 400 }
      );
    }
    const jobPriceCents = Math.round(Number(jobPriceUsd) * 100);
    const credit = Math.min(VISIT_DEPOSIT_CENTS, jobPriceCents);

    try {
      const updated = await markHired({
        id,
        jobPriceCents,
        creditCents: credit,
      });
      if (!updated) {
        return NextResponse.json(
          { error: "Reservation not found or not confirmed" },
          { status: 404 }
        );
      }
      return NextResponse.json({ reservation: updated });
    } catch (e) {
      const message = e instanceof Error ? e.message : "Database error";
      return NextResponse.json({ error: message }, { status: 503 });
    }
  }

  return NextResponse.json({ error: "Unsupported update" }, { status: 400 });
}
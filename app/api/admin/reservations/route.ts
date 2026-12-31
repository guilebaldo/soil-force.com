import { NextRequest, NextResponse } from "next/server";
import {
  listReservations,
  markCashCollected,
  updateServiceTotal,
} from "@/lib/db";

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
  let body: {
    id?: string;
    serviceTotalUsd?: number;
    markCashCollected?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { id, serviceTotalUsd, markCashCollected: collectCash } = body;
  if (!id) {
    return NextResponse.json({ error: "id required" }, { status: 400 });
  }

  try {
    if (collectCash) {
      const updated = await markCashCollected(id);
      if (!updated) {
        return NextResponse.json(
          { error: "Reservation not found or not confirmed" },
          { status: 404 }
        );
      }
      return NextResponse.json({ reservation: updated });
    }

    if (serviceTotalUsd != null) {
      if (Number.isNaN(Number(serviceTotalUsd)) || Number(serviceTotalUsd) < 0) {
        return NextResponse.json({ error: "Invalid service total" }, { status: 400 });
      }
      const serviceTotalCents = Math.round(Number(serviceTotalUsd) * 100);
      const updated = await updateServiceTotal({ id, serviceTotalCents });
      if (!updated) {
        return NextResponse.json(
          { error: "Reservation not found or not confirmed" },
          { status: 404 }
        );
      }
      return NextResponse.json({ reservation: updated });
    }

    return NextResponse.json({ error: "Unsupported update" }, { status: 400 });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
import { NextResponse } from "next/server";
import { getCustomerEmailFromCookies } from "@/lib/customer-session";
import { listReservationsByCustomerEmail } from "@/lib/db";

export async function GET() {
  const email = await getCustomerEmailFromCookies();
  if (!email) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  try {
    const reservations = await listReservationsByCustomerEmail(email);
    return NextResponse.json({ email, reservations });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
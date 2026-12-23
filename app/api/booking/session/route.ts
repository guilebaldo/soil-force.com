import { NextRequest, NextResponse } from "next/server";
import { getReservationByCheckoutSession } from "@/lib/db";
import { getStripe, isStripeConfigured } from "@/lib/stripe";

export async function GET(request: NextRequest) {
  const sessionId = request.nextUrl.searchParams.get("session_id");
  if (!sessionId) {
    return NextResponse.json({ error: "session_id required" }, { status: 400 });
  }

  try {
    const reservation = await getReservationByCheckoutSession(sessionId);
    if (!reservation) {
      return NextResponse.json({ error: "Reservation not found" }, { status: 404 });
    }

    if (
      reservation.status === "pending_payment" &&
      isStripeConfigured()
    ) {
      const stripe = getStripe();
      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.payment_status === "paid") {
        const { confirmReservationPayment } = await import("@/lib/db");
        const pi =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;
        await confirmReservationPayment({
          id: reservation.id,
          paymentIntentId: pi,
        });
        reservation.status = "confirmed";
      }
    }

    return NextResponse.json({
      status: reservation.status,
      visitDate: reservation.visit_date,
      visitTime: reservation.visit_time,
      depositCents: reservation.deposit_cents,
      customerName: reservation.customer_name,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
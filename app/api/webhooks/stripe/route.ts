import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { confirmReservationPayment, getReservationById } from "@/lib/db";
import { trySendBookingConfirmationEmail } from "@/lib/send-booking-confirmation";
import { getStripe } from "@/lib/stripe";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    return NextResponse.json(
      { error: "STRIPE_WEBHOOK_SECRET is not configured" },
      { status: 503 }
    );
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  const stripe = getStripe();
  const raw = await request.text();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as Stripe.Checkout.Session;
    const reservationId = session.metadata?.reservation_id;
    if (reservationId && session.payment_status === "paid") {
      const existing = await getReservationById(reservationId);
      if (existing && existing.status === "pending_payment") {
        const pi =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id ?? null;
        const amountPaidCents =
          session.amount_total != null ? Number(session.amount_total) : existing.deposit_cents;
        await confirmReservationPayment({
          id: reservationId,
          paymentIntentId: pi,
          amountPaidCents,
        });
      }
      await trySendBookingConfirmationEmail(reservationId);
    }
  }

  return NextResponse.json({ received: true });
}
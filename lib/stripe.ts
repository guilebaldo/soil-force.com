import Stripe from "stripe";
import { getAppUrl, VISIT_DEPOSIT_CENTS, VISIT_DEPOSIT_USD } from "./config";

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY is not configured");
  }
  return new Stripe(key);
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

export async function createVisitCheckoutSession(input: {
  reservationId: string;
  customerEmail: string;
  visitDate: string;
  visitTime: string;
}): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  const base = getAppUrl();

  return stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: input.customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: VISIT_DEPOSIT_CENTS,
          product_data: {
            name: "On-site lawn visit deposit",
            description: `$${VISIT_DEPOSIT_USD} visit deposit — credited toward your job if you hire Soil Force.`,
          },
        },
      },
    ],
    metadata: {
      reservation_id: input.reservationId,
      visit_date: input.visitDate,
      visit_time: input.visitTime,
    },
    success_url: `${base}/book/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/book?cancelled=1`,
  });
}
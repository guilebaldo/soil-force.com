import Stripe from "stripe";
import { getAppUrl, VISIT_DEPOSIT_CENTS, VISIT_DEPOSIT_USD } from "./config";
import { FULL_TRAILER_VOLUME_LABEL, type BookingType, type PaymentOption } from "./booking-types";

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

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

export async function createBookingCheckoutSession(input: {
  reservationId: string;
  customerEmail: string;
  visitDate: string;
  visitTime: string;
  bookingType: BookingType;
  paymentOption: PaymentOption;
  checkoutCents: number;
  quotedTotalCents: number | null;
}): Promise<Stripe.Checkout.Session> {
  const stripe = getStripe();
  const base = getAppUrl();
  const isDeposit = input.paymentOption === "deposit";
  const isTrailer = input.bookingType === "full_trailer";

  const trailerSize = `${FULL_TRAILER_VOLUME_LABEL} Full Trailer Load`;
  const productName = isTrailer
    ? isDeposit
      ? `${trailerSize} — $${VISIT_DEPOSIT_USD} deposit`
      : `${trailerSize} — paid in full`
    : "Standard visit — $50 deposit";

  let description: string;
  if (isDeposit) {
    description = `${formatUsd(input.checkoutCents)} prepaid online. This amount is deducted from your cash payment when service is completed.`;
    if (isTrailer && input.quotedTotalCents != null) {
      description += ` ${FULL_TRAILER_VOLUME_LABEL} trailer quoted total: ${formatUsd(input.quotedTotalCents)}.`;
    } else if (isTrailer) {
      description += ` Service: ${FULL_TRAILER_VOLUME_LABEL} trailer delivery.`;
    }
  } else {
    description = `${trailerSize} paid online (${formatUsd(input.checkoutCents)}). Any adjustment at completion is handled on-site.`;
  }

  return stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: input.customerEmail,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: input.checkoutCents,
          product_data: {
            name: productName,
            description,
          },
        },
      },
    ],
    metadata: {
      reservation_id: input.reservationId,
      visit_date: input.visitDate,
      visit_time: input.visitTime,
      booking_type: input.bookingType,
      payment_option: input.paymentOption,
    },
    success_url: `${base}/book/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/book?cancelled=1`,
  });
}

/** @deprecated */
export async function createVisitCheckoutSession(input: {
  reservationId: string;
  customerEmail: string;
  visitDate: string;
  visitTime: string;
}): Promise<Stripe.Checkout.Session> {
  return createBookingCheckoutSession({
    ...input,
    bookingType: "visit",
    paymentOption: "deposit",
    checkoutCents: VISIT_DEPOSIT_CENTS,
    quotedTotalCents: null,
  });
}
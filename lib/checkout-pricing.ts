import type { BookingType, PaymentOption } from "./booking-types";
import { VISIT_DEPOSIT_CENTS } from "./config";
import { getAppSettings } from "./db";

export type CheckoutPricing = {
  checkoutCents: number;
  quotedTotalCents: number | null;
};

export async function resolveCheckoutPricing(input: {
  bookingType: BookingType;
  paymentOption: PaymentOption;
}): Promise<CheckoutPricing | { error: string; status: number }> {
  const settings = await getAppSettings();
  const trailerPrice = settings.full_trailer_price_cents;

  if (input.bookingType === "visit") {
    if (input.paymentOption !== "deposit") {
      return { error: "Standard visits only support the $50 deposit online", status: 400 };
    }
    return {
      checkoutCents: VISIT_DEPOSIT_CENTS,
      quotedTotalCents: null,
    };
  }

  if (input.paymentOption === "deposit") {
    return {
      checkoutCents: VISIT_DEPOSIT_CENTS,
      quotedTotalCents: trailerPrice,
    };
  }

  if (trailerPrice == null || trailerPrice <= 0) {
    return {
      error:
        "12 cubic yards Full Trailer online payment is not available yet. Choose the $50 deposit option — full online pay unlocks once pricing is set in admin.",
      status: 400,
    };
  }

  return {
    checkoutCents: trailerPrice,
    quotedTotalCents: trailerPrice,
  };
}
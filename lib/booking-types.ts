export type BookingType = "visit" | "full_trailer";
export type PaymentOption = "deposit" | "full";

export const BOOKING_TYPES: BookingType[] = ["visit", "full_trailer"];
export const PAYMENT_OPTIONS: PaymentOption[] = ["deposit", "full"];

/** Full Trailer capacity — price still comes from admin settings. */
export const FULL_TRAILER_VOLUME_LABEL = "12 cubic yards";

export function parseBookingType(value: unknown): BookingType | undefined {
  if (value === "visit" || value === "full_trailer") return value;
  return undefined;
}

export function parsePaymentOption(value: unknown): PaymentOption | undefined {
  if (value === "deposit" || value === "full") return value;
  return undefined;
}

export function bookingTypeLabel(type: BookingType): string {
  return type === "full_trailer" ? "Full Trailer Load" : "Standard Visit / Service";
}

/** Service name including trailer size where applicable. */
export function bookingTypeSummary(type: BookingType): string {
  return type === "full_trailer"
    ? `${bookingTypeLabel(type)} (${FULL_TRAILER_VOLUME_LABEL})`
    : bookingTypeLabel(type);
}

export function paymentOptionLabel(option: PaymentOption, bookingType: BookingType): string {
  if (option === "full") return "Pay full price online";
  return bookingType === "full_trailer"
    ? "Pay $50 deposit online (balance in cash at completion)"
    : "Pay $50 deposit online";
}
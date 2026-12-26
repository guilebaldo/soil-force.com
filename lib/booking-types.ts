export type BookingType = "visit" | "full_trailer";
export type PaymentOption = "deposit" | "full";

export const BOOKING_TYPES: BookingType[] = ["visit", "full_trailer"];
export const PAYMENT_OPTIONS: PaymentOption[] = ["deposit", "full"];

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

export function paymentOptionLabel(option: PaymentOption, bookingType: BookingType): string {
  if (option === "full") return "Pay full price online";
  return bookingType === "full_trailer"
    ? "Pay $50 deposit online (balance in cash at completion)"
    : "Pay $50 deposit online";
}
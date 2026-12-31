import type { BookingType } from "./booking-types";
import { bookingTypeSummary } from "./booking-types";

export function getGaMeasurementId(): string | undefined {
  const id = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
  return id || undefined;
}

function gtag(...args: unknown[]): void {
  if (typeof window === "undefined") return;
  const fn = window.gtag;
  if (typeof fn !== "function") return;
  fn(...args);
}

export function trackEvent(eventName: string, params?: Record<string, unknown>): void {
  gtag("event", eventName, params);
}

export function trackChatOpen(): void {
  trackEvent("chat_open");
}

export function trackGenerateLead(method: "whatsapp" | "sms"): void {
  trackEvent("generate_lead", { method });
}

export function trackBookVisitClick(location: string): void {
  trackEvent("book_visit_click", { location });
}

export function gaItemNameForBooking(bookingType: BookingType): string {
  return bookingType === "full_trailer"
    ? bookingTypeSummary("full_trailer")
    : bookingTypeSummary("visit");
}

export function trackBeginCheckout(input: {
  bookingType: BookingType;
  valueUsd: number;
}): void {
  const itemName = gaItemNameForBooking(input.bookingType);
  trackEvent("begin_checkout", {
    currency: "USD",
    value: input.valueUsd,
    items: [
      {
        item_name: itemName,
        quantity: 1,
        price: input.valueUsd,
      },
    ],
  });
}

export function trackPurchase(input: {
  transactionId: string;
  bookingType: BookingType;
  valueUsd: number;
}): void {
  const itemName = gaItemNameForBooking(input.bookingType);
  trackEvent("purchase", {
    transaction_id: input.transactionId,
    currency: "USD",
    value: input.valueUsd,
    items: [
      {
        item_name: itemName,
        quantity: 1,
        price: input.valueUsd,
      },
    ],
  });
}
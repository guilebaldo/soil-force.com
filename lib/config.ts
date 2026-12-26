/** Visit deposit in USD (credited toward job if customer hires). */
export const VISIT_DEPOSIT_USD = Number(
  process.env.VISIT_DEPOSIT_USD ?? process.env.NEXT_PUBLIC_VISIT_DEPOSIT_USD ?? "50"
);

export const VISIT_DEPOSIT_CENTS = Math.round(VISIT_DEPOSIT_USD * 100);

export const BUSINESS_TIMEZONE = process.env.BUSINESS_TIMEZONE ?? "America/Chicago";

/** Mon–Sat appointment window in business timezone (hour of day, 24h). Default 7:00–10:00 AM. */
export const BOOKING_START_HOUR = Number(process.env.BOOKING_START_HOUR ?? "7");
export const BOOKING_END_HOUR = Number(process.env.BOOKING_END_HOUR ?? "10");
/** Slot length in minutes (default 15-minute appointments). */
export const BOOKING_SLOT_MINUTES = Number(process.env.BOOKING_SLOT_MINUTES ?? "15");

/** Days ahead customers can book (configurable). */
export const BOOKING_MAX_DAYS_AHEAD = Number(process.env.BOOKING_MAX_DAYS_AHEAD ?? "60");

/** Unpaid checkout holds a slot for this many minutes, then the slot is available again. */
export const PENDING_PAYMENT_HOLD_MINUTES = Number(
  process.env.PENDING_PAYMENT_HOLD_MINUTES ?? "30"
);

/** Minimum travel time between appointment start times (blocks nearby slots). */
export const BOOKING_TRAVEL_BUFFER_MINUTES = Number(
  process.env.BOOKING_TRAVEL_BUFFER_MINUTES ?? "30"
);

export function getAppUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}
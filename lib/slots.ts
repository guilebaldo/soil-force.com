import {
  BOOKING_END_HOUR,
  BOOKING_MAX_DAYS_AHEAD,
  BOOKING_SLOT_MINUTES,
  BOOKING_START_HOUR,
  BUSINESS_TIMEZONE,
} from "./config";

const BOOKING_WEEKDAYS = [1, 2, 3, 4, 5, 6]; // Mon–Sat

function formatDateInTz(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIMEZONE });
}

function weekdayInTz(dateStr: string): number {
  const noon = new Date(`${dateStr}T12:00:00`);
  const name = noon.toLocaleDateString("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    weekday: "short",
  });
  const map: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  return map[name] ?? 0;
}

export function generateTimeSlots(): string[] {
  const slots: string[] = [];
  const startMins = BOOKING_START_HOUR * 60;
  const endMins = BOOKING_END_HOUR * 60;
  for (let m = startMins; m < endMins; m += BOOKING_SLOT_MINUTES) {
    const whole = Math.floor(m / 60);
    const mins = m % 60;
    const hour12 = whole % 12 === 0 ? 12 : whole % 12;
    const ampm = whole < 12 ? "AM" : "PM";
    const label =
      mins === 0
        ? `${hour12}:00 ${ampm}`
        : `${hour12}:${String(mins).padStart(2, "0")} ${ampm}`;
    slots.push(label);
  }
  return slots;
}

export function listBookableDates(): string[] {
  const dates: string[] = [];
  const now = new Date();
  for (let i = 0; i <= BOOKING_MAX_DAYS_AHEAD; i++) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + i);
    const iso = formatDateInTz(d);
    if (BOOKING_WEEKDAYS.includes(weekdayInTz(iso))) {
      dates.push(iso);
    }
  }
  return dates;
}

export function isValidBookableDate(dateStr: string): boolean {
  return listBookableDates().includes(dateStr);
}

export function isValidTimeSlot(slot: string): boolean {
  return generateTimeSlots().includes(slot);
}
import {
  BOOKING_END_HOUR,
  BOOKING_MAX_DAYS_AHEAD,
  BOOKING_SLOT_MINUTES,
  BOOKING_START_HOUR,
  BUSINESS_TIMEZONE,
} from "./config";

const BOOKING_WEEKDAYS = [1, 2, 3, 4, 5, 6]; // Mon–Sat

export function formatDateInTz(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: BUSINESS_TIMEZONE });
}

export function getTodayInBusinessTz(): string {
  return formatDateInTz(new Date());
}

export function weekdayInTz(dateStr: string): number {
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

export function isServiceDay(dateStr: string): boolean {
  return BOOKING_WEEKDAYS.includes(weekdayInTz(dateStr));
}

export function isPastDate(dateStr: string): boolean {
  return dateStr < getTodayInBusinessTz();
}

export function isoDateParts(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Calendar grid cells (Sun-start weeks) for a month; includes leading/trailing padding days. */
export function buildMonthCalendarGrid(year: number, month: number): Array<{
  iso: string;
  inMonth: boolean;
  day: number;
}> {
  const startWeekday = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: Array<{ iso: string; inMonth: boolean; day: number }> = [];

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;
  const daysInPrevMonth = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    cells.push({ iso: isoDateParts(prevYear, prevMonth, day), inMonth: false, day });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ iso: isoDateParts(year, month, day), inMonth: true, day });
  }

  const nextMonth = month === 12 ? 1 : month + 1;
  const nextYear = month === 12 ? year + 1 : year;
  let nextDay = 1;
  while (cells.length % 7 !== 0) {
    cells.push({
      iso: isoDateParts(nextYear, nextMonth, nextDay),
      inMonth: false,
      day: nextDay,
    });
    nextDay += 1;
  }

  return cells;
}
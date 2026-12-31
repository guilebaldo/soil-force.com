import { computeSlotStatuses } from "./availability";
import {
  buildMonthCalendarGrid,
  getTodayInBusinessTz,
  isPastDate,
  isServiceDay,
  listBookableDates,
} from "./slots";

export type CalendarDayStatus =
  | "other_month"
  | "inactive"
  | "past"
  | "full"
  | "available";

export function resolveCalendarDayStatus(input: {
  iso: string;
  inMonth: boolean;
  bookedTimes: string[];
  bookableSet: Set<string>;
  today: string;
}): CalendarDayStatus {
  if (!input.inMonth) return "other_month";
  if (input.iso < input.today) return "past";
  if (!isServiceDay(input.iso)) return "inactive";
  if (!input.bookableSet.has(input.iso)) return "inactive";
  const { available } = computeSlotStatuses(input.bookedTimes);
  return available.length === 0 ? "full" : "available";
}

export function buildMonthCalendarStatuses(
  year: number,
  month: number,
  bookedByDate: Map<string, string[]>
): {
  today: string;
  cells: Array<{ iso: string; inMonth: boolean; day: number; status: CalendarDayStatus }>;
  bookableDates: string[];
} {
  const today = getTodayInBusinessTz();
  const bookableDates = listBookableDates();
  const bookableSet = new Set(bookableDates);
  const grid = buildMonthCalendarGrid(year, month);

  const cells = grid.map((cell) => ({
    ...cell,
    status: resolveCalendarDayStatus({
      iso: cell.iso,
      inMonth: cell.inMonth,
      bookedTimes: bookedByDate.get(cell.iso) ?? [],
      bookableSet,
      today,
    }),
  }));

  return { today, cells, bookableDates };
}
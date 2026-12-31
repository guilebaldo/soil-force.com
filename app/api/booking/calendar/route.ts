import { NextRequest, NextResponse } from "next/server";
import { getBookedSlotsForDateRange } from "@/lib/db";
import { buildMonthCalendarStatuses } from "@/lib/calendar-day-status";
import { buildMonthCalendarGrid } from "@/lib/slots";

export async function GET(request: NextRequest) {
  const yearParam = request.nextUrl.searchParams.get("year");
  const monthParam = request.nextUrl.searchParams.get("month");
  const year = Number(yearParam);
  const month = Number(monthParam);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return NextResponse.json({ error: "year and month required" }, { status: 400 });
  }

  const grid = buildMonthCalendarGrid(year, month);
  const isos = grid.map((c) => c.iso).sort();
  const startDate = isos[0];
  const endDate = isos[isos.length - 1];

  try {
    const bookedByDate = await getBookedSlotsForDateRange(startDate, endDate);
    const payload = buildMonthCalendarStatuses(year, month, bookedByDate);
    return NextResponse.json({
      year,
      month,
      today: payload.today,
      cells: payload.cells,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
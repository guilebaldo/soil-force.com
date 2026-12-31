"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

export type CalendarDayStatus =
  | "other_month"
  | "inactive"
  | "past"
  | "full"
  | "available";

type CalendarCell = {
  iso: string;
  inMonth: boolean;
  day: number;
  status: CalendarDayStatus;
};

type Props = {
  selectedDate: string;
  onSelectDate: (iso: string) => void;
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function BookingMonthCalendar({ selectedDate, onSelectDate }: Props) {
  const initial = useMemo(() => parseYearMonth(selectedDate), [selectedDate]);
  const [viewYear, setViewYear] = useState(initial.year);
  const [viewMonth, setViewMonth] = useState(initial.month);
  const [cells, setCells] = useState<CalendarCell[]>([]);
  const [today, setToday] = useState("");
  const [loading, setLoading] = useState(false);

  const loadMonth = useCallback(async (year: number, month: number) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/booking/calendar?year=${year}&month=${month}`
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load calendar");
      setCells(data.cells ?? []);
      setToday(data.today ?? "");
    } catch {
      setCells([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMonth(viewYear, viewMonth);
  }, [viewYear, viewMonth, loadMonth]);

  useEffect(() => {
    if (!selectedDate) return;
    const { year, month } = parseYearMonth(selectedDate);
    setViewYear(year);
    setViewMonth(month);
  }, [selectedDate]);

  function goPrev() {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function goNext() {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const monthLabel = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).toLocaleDateString(
    "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" }
  );

  return (
    <div className="booking-calendar" aria-label="Appointment month calendar">
      <div className="booking-calendar-header">
        <button
          type="button"
          className="btn btn-sm btn-outline-success booking-calendar-nav"
          onClick={goPrev}
          aria-label="Previous month"
        >
          ‹
        </button>
        <div className="booking-calendar-title fw-semibold">{monthLabel}</div>
        <button
          type="button"
          className="btn btn-sm btn-outline-success booking-calendar-nav"
          onClick={goNext}
          aria-label="Next month"
        >
          ›
        </button>
      </div>

      <div className="booking-calendar-weekdays" aria-hidden>
        {WEEKDAYS.map((d) => (
          <span key={d} className="booking-calendar-weekday">
            {d}
          </span>
        ))}
      </div>

      <div className="booking-calendar-grid" role="grid">
        {cells.map((cell) => {
          const isSelected = cell.iso === selectedDate;
          const isToday = cell.iso === today;
          const disabled =
            !cell.inMonth ||
            cell.status === "other_month" ||
            cell.status === "inactive" ||
            cell.status === "past" ||
            cell.status === "full";

          return (
            <button
              key={`${cell.iso}-${cell.inMonth}`}
              type="button"
              role="gridcell"
              disabled={disabled}
              className={[
                "booking-calendar-day",
                `status-${cell.status}`,
                cell.inMonth ? "in-month" : "out-month",
                isSelected ? "selected" : "",
                isToday ? "today" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => {
                if (!disabled) onSelectDate(cell.iso);
              }}
              aria-label={`${cell.iso}${isToday ? ", today" : ""}${isSelected ? ", selected" : ""}`}
              aria-current={isSelected ? "date" : undefined}
            >
              <span className="day-num">{cell.day}</span>
              {cell.status === "full" && cell.inMonth && (
                <span className="day-badge" title="Fully booked">
                  Full
                </span>
              )}
            </button>
          );
        })}
      </div>

      {loading && <p className="small text-muted mt-2 mb-0">Updating calendar…</p>}

      <ul className="booking-calendar-legend small text-muted mb-0 mt-2">
        <li>
          <span className="legend-swatch available" /> Available
        </li>
        <li>
          <span className="legend-swatch today" /> Today
        </li>
        <li>
          <span className="legend-swatch full" /> Fully booked
        </li>
        <li>
          <span className="legend-swatch inactive" /> Closed / unavailable
        </li>
      </ul>
    </div>
  );
}

function parseYearMonth(iso: string): { year: number; month: number } {
  if (iso && /^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m] = iso.split("-").map(Number);
    return { year: y, month: m };
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}
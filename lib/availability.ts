import {
  BOOKING_SLOT_MINUTES,
  BOOKING_TRAVEL_BUFFER_MINUTES,
} from "./config";
import { generateTimeSlots } from "./slots";

export type SlotBlockReason = "booked" | "travel_buffer";

export type SlotStatus = {
  time: string;
  status: "available" | SlotBlockReason;
};

const SLOT_LABEL = /^(\d{1,2}):(\d{2}) (AM|PM)$/;

export function visitTimeLabelToMinutes(label: string): number | null {
  const match = label.trim().match(SLOT_LABEL);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3];
  if (meridiem === "AM") {
    if (hour === 12) hour = 0;
  } else if (hour !== 12) {
    hour += 12;
  }
  return hour * 60 + minute;
}

export function conflictsWithTravelBuffer(
  candidateMinutes: number,
  bookedMinutes: number
): boolean {
  const minSeparation = BOOKING_SLOT_MINUTES + BOOKING_TRAVEL_BUFFER_MINUTES;
  return Math.abs(candidateMinutes - bookedMinutes) < minSeparation;
}

export function computeSlotStatuses(bookedLabels: string[]): {
  available: string[];
  blocked: Array<{ time: string; reason: SlotBlockReason }>;
  statuses: SlotStatus[];
} {
  const all = generateTimeSlots();
  const bookedSet = new Set(bookedLabels);
  const bookedMinutes = bookedLabels
    .map(visitTimeLabelToMinutes)
    .filter((m): m is number => m !== null);

  const blocked: Array<{ time: string; reason: SlotBlockReason }> = [];
  const available: string[] = [];
  const statuses: SlotStatus[] = [];

  for (const slot of all) {
    const candidate = visitTimeLabelToMinutes(slot);
    if (candidate === null) continue;

    if (bookedSet.has(slot)) {
      blocked.push({ time: slot, reason: "booked" });
      statuses.push({ time: slot, status: "booked" });
      continue;
    }

    const buffered = bookedMinutes.some((bm) => conflictsWithTravelBuffer(candidate, bm));
    if (buffered) {
      blocked.push({ time: slot, reason: "travel_buffer" });
      statuses.push({ time: slot, status: "travel_buffer" });
    } else {
      available.push(slot);
      statuses.push({ time: slot, status: "available" });
    }
  }

  return { available, blocked, statuses };
}

export function isSlotBookable(bookedLabels: string[], candidateSlot: string): boolean {
  const { available } = computeSlotStatuses(bookedLabels);
  return available.includes(candidateSlot);
}
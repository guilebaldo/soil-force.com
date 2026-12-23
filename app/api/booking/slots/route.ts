import { NextRequest, NextResponse } from "next/server";
import { getBookedSlots } from "@/lib/db";
import { generateTimeSlots, isValidBookableDate } from "@/lib/slots";

export async function GET(request: NextRequest) {
  const date = request.nextUrl.searchParams.get("date");
  if (!date || !isValidBookableDate(date)) {
    return NextResponse.json({ error: "Invalid date" }, { status: 400 });
  }

  try {
    const all = generateTimeSlots();
    const booked = await getBookedSlots(date);
    const available = all.filter((s) => !booked.includes(s));
    return NextResponse.json({ date, available, all });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Database error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
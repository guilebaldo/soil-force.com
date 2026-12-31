import { NextResponse } from "next/server";
import { listBookableDates } from "@/lib/slots";

export async function GET() {
  return NextResponse.json({ dates: listBookableDates() });
}
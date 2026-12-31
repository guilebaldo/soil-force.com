import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import {
  createReservation,
  getBookedSlots,
  setCheckoutSession,
} from "@/lib/db";
import { parseBookingType, parsePaymentOption } from "@/lib/booking-types";
import { resolveCheckoutPricing } from "@/lib/checkout-pricing";
import { createBookingCheckoutSession, isStripeConfigured } from "@/lib/stripe";
import { isSlotBookable } from "@/lib/availability";
import { generateTimeSlots, isValidBookableDate, isValidTimeSlot } from "@/lib/slots";

type Body = {
  visitDate?: string;
  visitTime?: string;
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  bookingType?: string;
  paymentOption?: string;
};

function parseCoordinate(value: unknown): number | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return undefined;
  return n;
}

function isValidCoordinates(lat?: number | null, lng?: number | null): boolean {
  const hasLat = lat != null;
  const hasLng = lng != null;
  if (!hasLat && !hasLng) return true;
  if (!hasLat || !hasLng) return false;
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

export async function POST(request: NextRequest) {
  if (!isStripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe is not configured. Set STRIPE_SECRET_KEY (test mode)." },
      { status: 503 }
    );
  }

  let body: Body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const {
    visitDate,
    visitTime,
    name,
    email,
    phone,
    address,
    notes,
    latitude: bodyLatitude,
    longitude: bodyLongitude,
  } = body;

  const bookingType = parseBookingType(body.bookingType) ?? "visit";
  const paymentOption = parsePaymentOption(body.paymentOption) ?? "deposit";

  const latitude = parseCoordinate(bodyLatitude);
  const longitude = parseCoordinate(bodyLongitude);
  if (latitude === undefined || longitude === undefined) {
    return NextResponse.json({ error: "Invalid latitude or longitude" }, { status: 400 });
  }
  if (!isValidCoordinates(latitude, longitude)) {
    return NextResponse.json({ error: "Latitude and longitude are out of range" }, { status: 400 });
  }

  if (
    !visitDate ||
    !visitTime ||
    !name?.trim() ||
    !email?.trim() ||
    !phone?.trim() ||
    !address?.trim()
  ) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  if (!isValidBookableDate(visitDate) || !isValidTimeSlot(visitTime)) {
    return NextResponse.json({ error: "Invalid date or time" }, { status: 400 });
  }

  const pricing = await resolveCheckoutPricing({ bookingType, paymentOption });
  if ("error" in pricing) {
    return NextResponse.json({ error: pricing.error }, { status: pricing.status });
  }

  try {
    if (!generateTimeSlots().includes(visitTime)) {
      return NextResponse.json({ error: "Invalid time slot" }, { status: 400 });
    }

    const booked = await getBookedSlots(visitDate);
    if (!isSlotBookable(booked, visitTime)) {
      return NextResponse.json(
        {
          error: booked.includes(visitTime)
            ? "That time slot was just booked. Please choose another."
            : "That time is unavailable due to travel time between appointments. Please choose another slot.",
        },
        { status: 409 }
      );
    }

    const bookedAgain = await getBookedSlots(visitDate);
    if (!isSlotBookable(bookedAgain, visitTime)) {
      return NextResponse.json(
        {
          error: bookedAgain.includes(visitTime)
            ? "That time slot was just booked. Please choose another."
            : "That time is unavailable due to travel time between appointments. Please choose another slot.",
        },
        { status: 409 }
      );
    }

    const id = randomUUID();
    await createReservation({
      id,
      visitDate,
      visitTime,
      customerName: name.trim(),
      customerEmail: email.trim().toLowerCase(),
      customerPhone: phone.trim(),
      propertyAddress: address.trim(),
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      notes: notes?.trim(),
      bookingType,
      paymentOption,
      quotedTotalCents: pricing.quotedTotalCents,
      checkoutCents: pricing.checkoutCents,
    });

    const session = await createBookingCheckoutSession({
      reservationId: id,
      customerEmail: email.trim().toLowerCase(),
      visitDate,
      visitTime,
      bookingType,
      paymentOption,
      checkoutCents: pricing.checkoutCents,
      quotedTotalCents: pricing.quotedTotalCents,
    });

    await setCheckoutSession(id, session.id);

    return NextResponse.json({
      checkoutUrl: session.url,
      reservationId: id,
      checkoutCents: pricing.checkoutCents,
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
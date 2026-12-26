"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  PropertyLocationPicker,
  mapsPinConfirmationRequired,
  type PropertyLocationValue,
} from "./PropertyLocationPicker";
import { getGoogleMapsApiKey } from "@/lib/google-maps-config";
import type { BookingType, PaymentOption } from "@/lib/booking-types";
import { bookingTypeLabel, paymentOptionLabel } from "@/lib/booking-types";
import { BookingMonthCalendar } from "./BookingMonthCalendar";

const VISIT_DEPOSIT_USD = Number(process.env.NEXT_PUBLIC_VISIT_DEPOSIT_USD ?? "50");
const VISIT_DEPOSIT_CENTS = Math.round(VISIT_DEPOSIT_USD * 100);

function formatUsdFromCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function BookVisitForm() {
  const searchParams = useSearchParams();
  const cancelled = searchParams.get("cancelled");

  const [visitDate, setVisitDate] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [slotStatuses, setSlotStatuses] = useState<
    Array<{ time: string; status: string }>
  >([]);
  const [visitTime, setVisitTime] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    cancelled ? "Checkout was cancelled. Your appointment is not reserved until payment is complete." : null
  );
  const [location, setLocation] = useState<PropertyLocationValue>({
    address: "",
    latitude: null,
    longitude: null,
    pinConfirmed: false,
  });
  const [bookingType, setBookingType] = useState<BookingType>("visit");
  const [paymentOption, setPaymentOption] = useState<PaymentOption>("deposit");
  const [fullTrailerPriceCents, setFullTrailerPriceCents] = useState<number | null>(null);

  const mapsEnabled = Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    fetch("/api/booking/settings")
      .then((r) => r.json())
      .then((data) => setFullTrailerPriceCents(data.fullTrailerPriceCents ?? null))
      .catch(() => setFullTrailerPriceCents(null));
  }, []);

  useEffect(() => {
    fetch("/api/booking/dates")
      .catch(() => null)
      .then(async (r) => {
        const fallback = buildDatesClient();
        const dates: string[] = r?.ok ? ((await r.json()).dates ?? fallback) : fallback;
        setVisitDate((current) => current || dates[0] || "");
      });
  }, []);

  const loadSlots = useCallback(async (date: string) => {
    if (!date) return;
    setLoadingSlots(true);
    setVisitTime("");
    try {
      const res = await fetch(`/api/booking/slots?date=${encodeURIComponent(date)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not load times");
      setSlots(data.available ?? []);
      setSlotStatuses(data.statuses ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load times");
      setSlots([]);
      setSlotStatuses([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (visitDate) void loadSlots(visitDate);
  }, [visitDate, loadSlots]);

  useEffect(() => {
    if (bookingType === "visit") setPaymentOption("deposit");
  }, [bookingType]);

  const checkoutCents = useMemo(() => {
    if (bookingType === "visit") return VISIT_DEPOSIT_CENTS;
    if (paymentOption === "full" && fullTrailerPriceCents != null) return fullTrailerPriceCents;
    return VISIT_DEPOSIT_CENTS;
  }, [bookingType, paymentOption, fullTrailerPriceCents]);

  const checkoutLabel = useMemo(() => {
    if (bookingType === "visit") {
      return `Continue to pay $${VISIT_DEPOSIT_USD} deposit`;
    }
    if (paymentOption === "full" && fullTrailerPriceCents != null) {
      return `Continue to pay ${formatUsdFromCents(fullTrailerPriceCents)} in full`;
    }
    return `Continue to pay $${VISIT_DEPOSIT_USD} deposit`;
  }, [bookingType, paymentOption, fullTrailerPriceCents]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const address = location.address.trim() || String(new FormData(e.currentTarget).get("address") ?? "").trim();
    if (mapsEnabled && mapsPinConfirmationRequired()) {
      if (location.latitude == null || location.longitude == null) {
        setError("Please search for your address or drop a pin on the map to mark your property.");
        return;
      }
      if (!location.pinConfirmed) {
        setError("Please confirm that the pin marks your property location before continuing to payment.");
        return;
      }
    }

    if (!visitDate) {
      setError("Please select an available date on the calendar.");
      return;
    }

    if (bookingType === "full_trailer" && paymentOption === "full" && fullTrailerPriceCents == null) {
      setError(
        "Full online payment for Full Trailer is not available yet. Choose the $50 deposit — pay in cash at completion with the deposit deducted."
      );
      return;
    }

    setSubmitting(true);
    const fd = new FormData(e.currentTarget);
    const payload = {
      visitDate,
      visitTime,
      name: String(fd.get("name") ?? ""),
      email: String(fd.get("email") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      address,
      latitude: location.latitude ?? undefined,
      longitude: location.longitude ?? undefined,
      notes: String(fd.get("notes") ?? ""),
      bookingType,
      paymentOption,
    };

    try {
      const res = await fetch("/api/booking/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Checkout failed");
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      throw new Error("No checkout URL returned");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setSubmitting(false);
    }
  }

  return (
    <>
      {error && (
        <div className="alert alert-danger" role="alert">
          {error}
        </div>
      )}

      <div className="book-card">
        <form onSubmit={onSubmit}>
          <div className="row g-3">
            <div className="col-12">
              <label className="form-label fw-semibold">What are you booking? *</label>
              <div className="booking-type-grid">
                {(["visit", "full_trailer"] as BookingType[]).map((type) => (
                  <label
                    key={type}
                    className={`booking-type-option ${bookingType === type ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="bookingType"
                      value={type}
                      checked={bookingType === type}
                      onChange={() => setBookingType(type)}
                      className="visually-hidden"
                    />
                    <span className="fw-semibold">{bookingTypeLabel(type)}</span>
                    <span className="small text-muted d-block mt-1">
                      {type === "visit"
                        ? `$${VISIT_DEPOSIT_USD} prepaid deposit online — deducted from cash when service is completed.`
                        : "Full trailer delivery — $50 deposit or pay full price online when configured."}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {bookingType === "full_trailer" && (
              <div className="col-12">
                <label className="form-label fw-semibold">Payment option *</label>
                <div className="booking-type-grid">
                  {(["deposit", "full"] as PaymentOption[]).map((option) => {
                    const fullDisabled = option === "full" && fullTrailerPriceCents == null;
                    return (
                      <label
                        key={option}
                        className={`booking-type-option ${paymentOption === option ? "selected" : ""} ${fullDisabled ? "disabled-option" : ""}`}
                      >
                        <input
                          type="radio"
                          name="paymentOption"
                          value={option}
                          checked={paymentOption === option}
                          disabled={fullDisabled}
                          onChange={() => setPaymentOption(option)}
                          className="visually-hidden"
                        />
                        <span className="fw-semibold">{paymentOptionLabel(option, "full_trailer")}</span>
                        <span className="small text-muted d-block mt-1">
                          {option === "deposit"
                            ? `$${VISIT_DEPOSIT_USD} online now; remaining balance in cash at delivery (deposit deducted).`
                            : fullTrailerPriceCents != null
                              ? `${formatUsdFromCents(fullTrailerPriceCents)} charged online in full.`
                              : "Available once Full Trailer price is set — use $50 deposit for now."}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="col-12 min-w-0">
              <label className="form-label fw-semibold">Appointment date *</label>
              <input type="hidden" name="visitDate" value={visitDate} readOnly />
              <BookingMonthCalendar
                selectedDate={visitDate}
                onSelectDate={(iso) => setVisitDate(iso)}
              />
            </div>
            <div className="col-12 min-w-0">
              <label className="form-label fw-semibold">Appointment time *</label>
              <select
                className="form-select"
                required
                value={visitTime}
                onChange={(e) => setVisitTime(e.target.value)}
                disabled={loadingSlots || !visitDate || slots.length === 0}
              >
                <option value="">
                  {loadingSlots
                    ? "Loading…"
                    : !visitDate
                      ? "Select a date first"
                      : slots.length === 0
                        ? "No times available this day"
                        : "Select a 15-min slot…"}
                </option>
                {(slotStatuses.length > 0 ? slotStatuses : slots.map((t) => ({ time: t, status: "available" }))).map(
                  (s) => (
                    <option key={s.time} value={s.time} disabled={s.status !== "available"}>
                      {s.time}
                      {s.status === "travel_buffer"
                        ? " — travel buffer"
                        : s.status === "booked"
                          ? " — booked"
                          : ""}
                    </option>
                  )
                )}
              </select>
              <p className="form-text small mb-0">
                15-minute slots, 7:00–10:00 AM (Mon–Sat). We keep a 30-minute travel buffer between
                appointments.
              </p>
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Your name *</label>
              <input name="name" className="form-control" required autoComplete="name" />
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Phone *</label>
              <input name="phone" type="tel" className="form-control" required autoComplete="tel" />
            </div>
            <div className="col-12">
              <label className="form-label fw-semibold">Email *</label>
              <input name="email" type="email" className="form-control" required autoComplete="email" />
            </div>
            <PropertyLocationPicker
              value={location}
              onChange={setLocation}
              disabled={submitting}
            />
            <div className="col-12">
              <label className="form-label fw-semibold">Notes (optional)</label>
              <textarea name="notes" className="form-control" rows={3} />
            </div>

            <div className="col-12">
              <div className="checkout-summary p-3">
                <div className="fw-semibold mb-1">Checkout summary</div>
                <p className="small mb-2">
                  You will pay <strong>{formatUsdFromCents(checkoutCents)}</strong> now by card (Stripe).{" "}
                  {paymentOption === "deposit" || bookingType === "visit" ? (
                    <>
                      That prepaid amount is <strong>deducted from cash</strong> when service is completed.
                    </>
                  ) : (
                    <>This covers the Full Trailer Load per current admin pricing.</>
                  )}
                </p>
                {bookingType === "full_trailer" &&
                  paymentOption === "deposit" &&
                  fullTrailerPriceCents != null && (
                    <p className="small text-muted mb-0">
                      Quoted trailer total: {formatUsdFromCents(fullTrailerPriceCents)} (cash balance due at
                      completion after ${VISIT_DEPOSIT_USD} credit).
                    </p>
                  )}
              </div>
            </div>

            <div className="col-12">
              <button type="submit" className="btn-book" disabled={submitting || !visitTime}>
                {submitting ? "Redirecting to payment…" : checkoutLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </>
  );
}

export default function BookVisitPage() {
  return (
    <>
      <nav className="navbar navbar-expand-lg border-bottom book-nav" style={{ borderColor: "var(--green-mid)" }}>
        <div className="container py-2 min-w-0">
          <a className="navbar-brand" href="/">
            <img src="/images/logo.png" alt="Soil Force" height={48} />
          </a>
          <div className="ms-auto d-flex gap-3 align-items-center">
            <a href="/">Home</a>
            <a href="tel:+17262343062" className="btn btn-success rounded-pill px-3">
              (726) 234-3062
            </a>
          </div>
        </div>
      </nav>

      <header className="book-page-header">
        <div className="container px-3">
          <p className="text-uppercase small fw-bold mb-2" style={{ color: "var(--gold)", letterSpacing: ".14em" }}>
            Appointments
          </p>
          <h1 className="mb-2">Book with Soil Force</h1>
          <p className="mb-0 opacity-90 mx-auto" style={{ maxWidth: 640 }}>
            Choose a <strong>15-minute appointment</strong> between{" "}
            <strong>7:00 and 10:00 AM</strong> (Mon–Sat). Pay a{" "}
            <strong>${VISIT_DEPOSIT_USD} USD</strong> prepaid deposit online (or full trailer price when offered).
            Your prepaid amount is <strong>deducted from cash payment</strong> when service is completed.
          </p>
        </div>
      </header>

      <main className="container py-5 min-w-0 book-main">
        <div className="row g-4 justify-content-center min-w-0">
          <div className="col-lg-7 min-w-0">
            <div className="book-policy mb-4">
              <strong>How it works</strong>
              <ul className="mb-0 mt-2">
                <li>Pick a date and a 15-minute slot (7:00–10:00 AM, Mon–Sat).</li>
                <li>Confirm your property location on the map (satellite view helps verify your yard).</li>
                <li>
                  Pay online via Stripe (${VISIT_DEPOSIT_USD} deposit for visits / trailer deposit, or full trailer
                  price when configured).
                </li>
                <li>
                  Your booking is <strong>confirmed only after payment succeeds</strong>.
                </li>
                <li>
                  At service completion, your prepaid amount is <strong>credited toward the final total</strong> — you
                  pay any remaining balance in cash.
                </li>
              </ul>
            </div>

            <Suspense fallback={<div className="book-card">Loading form…</div>}>
              <BookVisitForm />
            </Suspense>
          </div>
        </div>
      </main>
    </>
  );
}

function buildDatesClient(): string[] {
  const out: string[] = [];
  const now = new Date();
  for (let i = 0; i <= 60; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    const day = d.getDay();
    if (day >= 1 && day <= 6) {
      out.push(d.toISOString().slice(0, 10));
    }
  }
  return out;
}
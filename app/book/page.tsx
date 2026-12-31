"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  PropertyLocationPicker,
  mapsPinConfirmationRequired,
  PROPERTY_ADDRESS_FIELD_ID,
  type LocationFieldValidation,
  type PropertyLocationValue,
} from "./PropertyLocationPicker";
import { getGoogleMapsApiKey } from "@/lib/google-maps-config";
import type { BookingType, PaymentOption } from "@/lib/booking-types";
import { trackBeginCheckout } from "@/lib/analytics";
import {
  bookingTypeLabel,
  bookingTypeSummary,
  FULL_TRAILER_VOLUME_LABEL,
  paymentOptionLabel,
} from "@/lib/booking-types";
import { BookingMonthCalendar } from "./BookingMonthCalendar";
import { BookSiteNav } from "./BookSiteNav";

const VISIT_DEPOSIT_USD = Number(process.env.NEXT_PUBLIC_VISIT_DEPOSIT_USD ?? "50");
const VISIT_DEPOSIT_CENTS = Math.round(VISIT_DEPOSIT_USD * 100);

function formatUsdFromCents(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

type BookFieldKey =
  | "visitDate"
  | "visitTime"
  | "paymentOption"
  | "name"
  | "phone"
  | "email"
  | "address"
  | "locationPin"
  | "pinConfirm";

const BOOK_FIELD_ORDER: BookFieldKey[] = [
  "visitDate",
  "visitTime",
  "paymentOption",
  "name",
  "phone",
  "email",
  "address",
  "locationPin",
  "pinConfirm",
];

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function scrollToBookField(key: BookFieldKey): void {
  const el = document.querySelector(`[data-book-field="${key}"]`);
  if (!(el instanceof HTMLElement)) return;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  const focusable = el.querySelector<HTMLElement>(
    'input:not([type="hidden"]):not([disabled]), select:not([disabled]), textarea:not([disabled])'
  );
  if (focusable) {
    focusable.focus({ preventScroll: true });
    return;
  }
  if (key === "visitDate" || key === "locationPin") {
    el.focus({ preventScroll: true });
  }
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
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<BookFieldKey, string>>>({});
  const [validationSummary, setValidationSummary] = useState<string | null>(null);

  const mapsEnabled = Boolean(getGoogleMapsApiKey());
  const mapsPinRequired = mapsEnabled && mapsPinConfirmationRequired();

  const clearFieldError = useCallback((key: BookFieldKey) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setValidationSummary(null);
  }, []);

  const locationValidation = useMemo((): LocationFieldValidation | undefined => {
    const v: LocationFieldValidation = {};
    if (fieldErrors.address) v.address = fieldErrors.address;
    if (fieldErrors.locationPin) v.locationPin = fieldErrors.locationPin;
    if (fieldErrors.pinConfirm) v.pinConfirm = fieldErrors.pinConfirm;
    return Object.keys(v).length ? v : undefined;
  }, [fieldErrors]);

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

    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const email = String(fd.get("email") ?? "").trim();
    const phone = String(fd.get("phone") ?? "").trim();
    const address =
      location.address.trim() || String(fd.get("address") ?? "").trim();

    const nextErrors: Partial<Record<BookFieldKey, string>> = {};

    if (!visitDate) {
      nextErrors.visitDate = "Select an appointment date on the calendar.";
    }
    if (!visitTime) {
      nextErrors.visitTime = "Choose a 15-minute appointment time.";
    }
    if (
      bookingType === "full_trailer" &&
      paymentOption === "full" &&
      fullTrailerPriceCents == null
    ) {
      nextErrors.paymentOption = `Full online payment is not available yet. Choose the $${VISIT_DEPOSIT_USD} deposit.`;
    }
    if (!name) {
      nextErrors.name = "Enter your name.";
    }
    if (!phone) {
      nextErrors.phone = "Enter your phone number.";
    }
    if (!email) {
      nextErrors.email = "Enter your email address.";
    } else if (!isValidEmail(email)) {
      nextErrors.email = "Enter a valid email address.";
    }
    if (!address) {
      nextErrors.address = "Enter your property street address.";
    }
    if (mapsPinRequired) {
      if (location.latitude == null || location.longitude == null) {
        nextErrors.locationPin =
          "Search for your address, use GPS, or drop a pin on the map.";
      } else if (!location.pinConfirmed) {
        nextErrors.pinConfirm =
          "Check the box to confirm the pin marks your property.";
      }
    }

    const firstMissing = BOOK_FIELD_ORDER.find((key) => nextErrors[key]);
    if (firstMissing) {
      setFieldErrors(nextErrors);
      setValidationSummary("Please complete the highlighted fields below.");
      scrollToBookField(firstMissing);
      return;
    }

    setFieldErrors({});
    setValidationSummary(null);

    trackBeginCheckout({
      bookingType,
      valueUsd: checkoutCents / 100,
    });

    setSubmitting(true);
    const payload = {
      visitDate,
      visitTime,
      name,
      email,
      phone,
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
        <form onSubmit={onSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12" data-book-field="bookingType">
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
                      onChange={() => {
                        setBookingType(type);
                        clearFieldError("paymentOption");
                      }}
                      className="visually-hidden"
                    />
                    <span className="fw-semibold">
                      {type === "full_trailer" ? bookingTypeSummary(type) : bookingTypeLabel(type)}
                    </span>
                    <span className="small text-muted d-block mt-1">
                      {type === "visit"
                        ? `$${VISIT_DEPOSIT_USD} prepaid deposit online — deducted from cash when service is completed.`
                        : `${FULL_TRAILER_VOLUME_LABEL} trailer delivery — $${VISIT_DEPOSIT_USD} deposit or pay full price online when configured.`}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            {bookingType === "full_trailer" && (
              <div className="col-12" data-book-field="paymentOption">
                <label className="form-label fw-semibold">Payment option *</label>
                {fieldErrors.paymentOption && (
                  <p className="book-field-hint" role="alert">
                    {fieldErrors.paymentOption}
                  </p>
                )}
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
                          onChange={() => {
                            setPaymentOption(option);
                            clearFieldError("paymentOption");
                          }}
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

            <div
              className="col-12 min-w-0"
              data-book-field="visitDate"
              tabIndex={-1}
            >
              <label className="form-label fw-semibold">Appointment date *</label>
              <input type="hidden" name="visitDate" value={visitDate} readOnly />
              {fieldErrors.visitDate && (
                <p className="book-field-hint" role="alert">
                  {fieldErrors.visitDate}
                </p>
              )}
              <BookingMonthCalendar
                selectedDate={visitDate}
                onSelectDate={(iso) => {
                  setVisitDate(iso);
                  clearFieldError("visitDate");
                }}
              />
            </div>
            <div className="col-12 min-w-0" data-book-field="visitTime">
              <label className="form-label fw-semibold">Appointment time *</label>
              {fieldErrors.visitTime && (
                <p className="book-field-hint" role="alert">
                  {fieldErrors.visitTime}
                </p>
              )}
              <select
                className={`form-select${fieldErrors.visitTime ? " book-field-invalid" : ""}`}
                required
                value={visitTime}
                onChange={(e) => {
                  setVisitTime(e.target.value);
                  clearFieldError("visitTime");
                }}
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
            <div className="col-md-6" data-book-field="name">
              <label className="form-label fw-semibold">Your name *</label>
              {fieldErrors.name && (
                <p className="book-field-hint" role="alert">
                  {fieldErrors.name}
                </p>
              )}
              <input
                name="name"
                className={`form-control${fieldErrors.name ? " book-field-invalid" : ""}`}
                required
                autoComplete="name"
                onChange={() => clearFieldError("name")}
              />
            </div>
            <div className="col-md-6" data-book-field="phone">
              <label className="form-label fw-semibold">Phone *</label>
              {fieldErrors.phone && (
                <p className="book-field-hint" role="alert">
                  {fieldErrors.phone}
                </p>
              )}
              <input
                name="phone"
                type="tel"
                className={`form-control${fieldErrors.phone ? " book-field-invalid" : ""}`}
                required
                autoComplete="tel"
                onChange={() => clearFieldError("phone")}
              />
            </div>
            <div className="col-12" data-book-field="email">
              <label className="form-label fw-semibold">Email *</label>
              {fieldErrors.email && (
                <p className="book-field-hint" role="alert">
                  {fieldErrors.email}
                </p>
              )}
              <input
                name="email"
                type="email"
                className={`form-control${fieldErrors.email ? " book-field-invalid" : ""}`}
                required
                autoComplete="email"
                onChange={() => clearFieldError("email")}
              />
            </div>
            <PropertyLocationPicker
              value={location}
              addressInputId={PROPERTY_ADDRESS_FIELD_ID}
              validation={locationValidation}
              onChange={(next) => {
                setLocation(next);
                if (next.address.trim()) clearFieldError("address");
                if (next.latitude != null && next.longitude != null) {
                  clearFieldError("locationPin");
                }
                if (next.pinConfirmed) clearFieldError("pinConfirm");
              }}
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
                    <>
                      This covers the {FULL_TRAILER_VOLUME_LABEL} Full Trailer Load per current admin pricing.
                    </>
                  )}
                </p>
                {bookingType === "full_trailer" &&
                  paymentOption === "deposit" &&
                  fullTrailerPriceCents != null && (
                    <p className="small text-muted mb-0">
                      {FULL_TRAILER_VOLUME_LABEL} trailer — quoted total{" "}
                      {formatUsdFromCents(fullTrailerPriceCents)} (cash balance due at completion after $
                      {VISIT_DEPOSIT_USD} credit).
                    </p>
                  )}
              </div>
            </div>

            <div className="col-12" data-book-field="submit">
              {validationSummary && (
                <p className="book-validation-summary mb-3" role="alert">
                  {validationSummary}
                </p>
              )}
              <button type="submit" className="btn-book" disabled={submitting}>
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
      <BookSiteNav />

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
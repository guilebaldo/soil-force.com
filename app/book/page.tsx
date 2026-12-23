"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  PropertyLocationPicker,
  mapsPinConfirmationRequired,
  type PropertyLocationValue,
} from "./PropertyLocationPicker";
import { getGoogleMapsApiKey } from "@/lib/google-maps-config";

const VISIT_DEPOSIT_USD = Number(process.env.NEXT_PUBLIC_VISIT_DEPOSIT_USD ?? "50");

function BookVisitForm() {
  const searchParams = useSearchParams();
  const cancelled = searchParams.get("cancelled");

  const [dates, setDates] = useState<string[]>([]);
  const [visitDate, setVisitDate] = useState("");
  const [slots, setSlots] = useState<string[]>([]);
  const [visitTime, setVisitTime] = useState("");
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(
    cancelled ? "Checkout was cancelled. Your visit is not reserved until payment is complete." : null
  );
  const [location, setLocation] = useState<PropertyLocationValue>({
    address: "",
    latitude: null,
    longitude: null,
    pinConfirmed: false,
  });
  const mapsEnabled = Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    fetch("/api/booking/dates")
      .catch(() => null)
      .then(async (r) => {
        if (!r?.ok) {
          const fallback = buildDatesClient();
          setDates(fallback);
          if (fallback[0]) setVisitDate(fallback[0]);
          return;
        }
        const data = await r.json();
        setDates(data.dates ?? []);
        if (data.dates?.[0]) setVisitDate(data.dates[0]);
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
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load times");
      setSlots([]);
    } finally {
      setLoadingSlots(false);
    }
  }, []);

  useEffect(() => {
    if (visitDate) void loadSlots(visitDate);
  }, [visitDate, loadSlots]);

  const formattedDateOptions = useMemo(
    () =>
      dates.map((d) => ({
        value: d,
        label: new Date(`${d}T12:00:00`).toLocaleDateString("en-US", {
          weekday: "short",
          month: "short",
          day: "numeric",
          year: "numeric",
        }),
      })),
    [dates]
  );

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
            <div className="col-md-6">
              <label className="form-label fw-semibold">Visit date *</label>
              <select
                className="form-select"
                required
                value={visitDate}
                onChange={(e) => setVisitDate(e.target.value)}
              >
                {formattedDateOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label fw-semibold">Visit time *</label>
              <select
                className="form-select"
                required
                value={visitTime}
                onChange={(e) => setVisitTime(e.target.value)}
                disabled={loadingSlots || slots.length === 0}
              >
                <option value="">
                  {loadingSlots
                    ? "Loading…"
                    : slots.length === 0
                      ? "No times available"
                      : "Select a time…"}
                </option>
                {slots.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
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
              <label className="form-label fw-semibold">Notes about your lawn (optional)</label>
              <textarea name="notes" className="form-control" rows={3} />
            </div>
            <div className="col-12">
              <button type="submit" className="btn-book" disabled={submitting || !visitTime}>
                {submitting ? "Redirecting to payment…" : `Continue to pay $${VISIT_DEPOSIT_USD} deposit`}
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
        <div className="container py-2">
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
            On-site visit
          </p>
          <h1 className="mb-2">Book a Lawn Visit</h1>
          <p className="mb-0 opacity-90 mx-auto" style={{ maxWidth: 640 }}>
            Schedule a visit with Soil Force. A <strong>${VISIT_DEPOSIT_USD} USD</strong> deposit is due when you book.
            If you hire us for the work, that <strong>${VISIT_DEPOSIT_USD}</strong> is credited toward your project total.
          </p>
        </div>
      </header>

      <main className="container py-5">
        <div className="row g-4 justify-content-center">
          <div className="col-lg-7">
            <div className="book-policy mb-4">
              <strong>How it works</strong>
              <ul className="mb-0 mt-2">
                <li>Pick a date and time (Mon–Sat, 7:00 AM – 6:00 PM).</li>
                <li>Confirm your property location on the map (satellite view helps verify your yard).</li>
                <li>Pay the ${VISIT_DEPOSIT_USD} visit deposit securely with card (Stripe).</li>
                <li>
                  Your booking is <strong>confirmed only after payment succeeds</strong>.
                </li>
                <li>
                  If you proceed with service, your deposit is applied to the job — you pay the remaining balance after
                  the ${VISIT_DEPOSIT_USD} credit.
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
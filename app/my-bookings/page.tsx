"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { BookSiteNav } from "../book/BookSiteNav";
import { bookingTypeSummary } from "@/lib/booking-types";

type Reservation = {
  id: string;
  status: string;
  visit_date: string;
  visit_time: string;
  property_address: string;
  latitude: number | null;
  longitude: number | null;
  booking_type: string;
  payment_option: string;
  amount_paid_cents: number | null;
  deposit_cents: number;
  remaining_balance_cents: number | null;
};

function usd(cents: number | null) {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function MyBookingsContent() {
  const params = useSearchParams();
  const errorParam = params.get("error");

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState<string | null>(null);
  const [rows, setRows] = useState<Reservation[]>([]);
  const [requestEmail, setRequestEmail] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    errorParam === "invalid_token"
      ? "That sign-in link is invalid or expired. Request a new one below."
      : null
  );
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await fetch("/api/customer/bookings");
    if (res.status === 401) {
      setEmail(null);
      setRows([]);
      setLoading(false);
      return;
    }
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Could not load bookings");
      setLoading(false);
      return;
    }
    setEmail(data.email);
    setRows(data.reservations ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function requestAccess(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);
    const res = await fetch("/api/customer/request-access", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: requestEmail }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? data.message ?? "Request failed");
      return;
    }
    if (data.emailDelivery === false) {
      setMessage(data.message);
      return;
    }
    setMessage(data.message ?? "Check your email for a sign-in link and code.");
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const res = await fetch("/api/customer/verify-code", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: requestEmail, code }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setError(data.error ?? "Invalid code");
      return;
    }
    void load();
  }

  async function signOut() {
    await fetch("/api/customer/logout", { method: "POST" });
    setEmail(null);
    setRows([]);
  }

  return (
    <main className="container py-5 min-w-0 book-main" style={{ maxWidth: 720 }}>
      <h1 className="h3 mb-3" style={{ fontFamily: "Playfair Display, serif", color: "var(--green-deep)" }}>
        My Bookings
      </h1>

      {loading && <p>Loading…</p>}

      {!loading && !email && (
        <div className="book-card">
          <p className="mb-3">
            Enter the email you used when booking. We&apos;ll send a one-time link and a 6-digit code (valid 15
            minutes).
          </p>
          {error && <div className="alert alert-danger">{error}</div>}
          {message && <div className="alert alert-info">{message}</div>}
          <form className="row g-3" onSubmit={(e) => void requestAccess(e)}>
            <div className="col-12">
              <label className="form-label fw-semibold">Email</label>
              <input
                type="email"
                className="form-control"
                required
                value={requestEmail}
                onChange={(e) => setRequestEmail(e.target.value)}
                autoComplete="email"
              />
            </div>
            <div className="col-12">
              <button type="submit" className="btn btn-success w-100" disabled={submitting}>
                {submitting ? "Sending…" : "Email me a sign-in link"}
              </button>
            </div>
          </form>
          <hr className="my-4" />
          <p className="small text-muted mb-2">Already have a code?</p>
          <form className="row g-2" onSubmit={(e) => void verifyCode(e)}>
            <div className="col-sm-6">
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                className="form-control"
                placeholder="6-digit code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
              />
            </div>
            <div className="col-sm-6">
              <button type="submit" className="btn btn-outline-success w-100" disabled={submitting}>
                Verify code
              </button>
            </div>
          </form>
        </div>
      )}

      {!loading && email && (
        <>
          <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <p className="mb-0 text-muted small">
              Signed in as <strong>{email}</strong>
            </p>
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => void signOut()}>
              Sign out
            </button>
          </div>

          {rows.length === 0 ? (
            <div className="book-card">
              <p className="mb-3">No bookings found for this email yet.</p>
              <a href="/book" className="btn btn-success">
                Book a visit
              </a>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {rows.map((r) => (
                <article key={r.id} className="book-card">
                  <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                    <strong>
                      {r.visit_date} · {r.visit_time}
                    </strong>
                    <span
                      className={`badge ${r.status === "confirmed" ? "bg-success" : r.status === "pending_payment" ? "bg-warning text-dark" : "bg-secondary"}`}
                    >
                      {r.status}
                    </span>
                  </div>
                  <p className="mb-1">
                    {bookingTypeSummary(r.booking_type === "full_trailer" ? "full_trailer" : "visit")}
                  </p>
                  <p className="mb-1 small">{r.property_address}</p>
                  {r.latitude != null && r.longitude != null && (
                    <p className="mb-2 small">
                      <a
                        href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        View map pin
                      </a>
                    </p>
                  )}
                  <p className="small text-muted mb-0">
                    Paid online: {usd(r.amount_paid_cents ?? r.deposit_cents)}
                    {r.remaining_balance_cents != null && r.remaining_balance_cents > 0
                      ? ` · Cash due: ${usd(r.remaining_balance_cents)}`
                      : null}
                  </p>
                </article>
              ))}
            </div>
          )}

          <div className="mt-4">
            <a href="/book" className="btn btn-success">
              Book another visit
            </a>
          </div>
        </>
      )}
    </main>
  );
}

export default function MyBookingsPage() {
  return (
    <>
      <BookSiteNav />
      <Suspense fallback={<main className="container py-5">Loading…</main>}>
        <MyBookingsContent />
      </Suspense>
    </>
  );
}
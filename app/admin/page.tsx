"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { bookingTypeLabel, bookingTypeSummary, FULL_TRAILER_VOLUME_LABEL } from "@/lib/booking-types";
import type { BookingType } from "@/lib/booking-types";

type Reservation = {
  id: string;
  status: string;
  visit_date: string;
  visit_time: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  property_address: string;
  latitude: number | null;
  longitude: number | null;
  booking_type: string;
  payment_option: string;
  quoted_total_cents: number | null;
  amount_paid_cents: number | null;
  deposit_cents: number;
  job_price_cents: number | null;
  credit_applied_cents: number | null;
  remaining_balance_cents: number | null;
  cash_collected_at: string | null;
};

type Settings = {
  full_trailer_price_cents: number | null;
};

function usd(cents: number | null) {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

export default function AdminDashboardPage() {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [serviceTotals, setServiceTotals] = useState<Record<string, string>>({});
  const [trailerPriceUsd, setTrailerPriceUsd] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const load = useCallback(async () => {
    const [resRes, setRes] = await Promise.all([
      fetch("/api/admin/reservations"),
      fetch("/api/admin/settings"),
    ]);
    const data = await resRes.json();
    const setData = await setRes.json();
    if (!resRes.ok) {
      setError(data.error ?? "Failed to load");
      return;
    }
    if (!setRes.ok) {
      setError(setData.error ?? "Failed to load settings");
      return;
    }
    setRows(data.reservations ?? []);
    const s = setData.settings as Settings;
    setSettings(s);
    setTrailerPriceUsd(
      s.full_trailer_price_cents != null ? (s.full_trailer_price_cents / 100).toFixed(2) : ""
    );
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveTrailerPrice(e: FormEvent) {
    e.preventDefault();
    setSavingSettings(true);
    const value = trailerPriceUsd.trim() === "" ? null : Number(trailerPriceUsd);
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullTrailerPriceUsd: value }),
    });
    const data = await res.json();
    setSavingSettings(false);
    if (!res.ok) {
      alert(data.error ?? "Could not save settings");
      return;
    }
    setSettings(data.settings);
    void load();
  }

  async function saveServiceTotal(id: string) {
    const usdVal = serviceTotals[id];
    if (usdVal === undefined || usdVal === "") {
      alert("Enter the final service total (USD).");
      return;
    }
    const res = await fetch("/api/admin/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, serviceTotalUsd: Number(usdVal) }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Update failed");
      return;
    }
    void load();
  }

  async function collectCash(id: string) {
    const res = await fetch("/api/admin/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, markCashCollected: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error ?? "Update failed");
      return;
    }
    void load();
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.href = "/admin/login";
  }

  const trailerUnset = settings?.full_trailer_price_cents == null;

  return (
    <div className="container py-4 min-w-0" style={{ maxWidth: "100%", overflowX: "clip" }}>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
      <style>{`
        html, body { overflow-x: clip; max-width: 100%; }
        .table td { word-break: break-word; }
      `}</style>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 mb-0">Reservations &amp; pricing</h1>
          <p className="text-muted small mb-0">Appointments, prepaid credits, and cash balances</p>
        </div>
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => void logout()}>
          Log out
        </button>
      </div>

      {error && <div className="alert alert-warning">{error}</div>}

      <div className="card mb-4 border-warning">
        <div className="card-body">
          <h2 className="h6 fw-bold">Full Trailer Load price ({FULL_TRAILER_VOLUME_LABEL})</h2>
          <p className="small text-muted mb-2">
            Customers select a <strong>{FULL_TRAILER_VOLUME_LABEL}</strong> full trailer load. Set the full price here
            to enable pay-in-full online at checkout.
          </p>
          {trailerUnset && (
            <p className="alert alert-warning py-2 small mb-3">
              <strong>Price not set.</strong> Customers can book the {FULL_TRAILER_VOLUME_LABEL} Full Trailer with the
              $50 deposit only until you set the full price here (enables pay-in-full online).
            </p>
          )}
          <form className="row g-2 align-items-end" onSubmit={(e) => void saveTrailerPrice(e)}>
            <div className="col-sm-4">
              <label className="form-label small">Price (USD)</label>
              <input
                type="number"
                min={0}
                step={0.01}
                className="form-control form-control-sm"
                placeholder="e.g. 850.00"
                value={trailerPriceUsd}
                onChange={(e) => setTrailerPriceUsd(e.target.value)}
              />
            </div>
            <div className="col-sm-auto">
              <button type="submit" className="btn btn-success btn-sm" disabled={savingSettings}>
                {savingSettings ? "Saving…" : "Save trailer price"}
              </button>
            </div>
            <p className="col-12 small text-muted mb-0">
              Current: {trailerUnset ? "Not configured" : usd(settings!.full_trailer_price_cents)}
            </p>
          </form>
        </div>
      </div>

      <div className="table-responsive">
        <table className="table table-sm table-bordered align-middle">
          <thead className="table-light">
            <tr>
              <th>Date / time</th>
              <th>Customer</th>
              <th>Service</th>
              <th>Address</th>
              <th>Status</th>
              <th>Prepaid</th>
              <th>Completion / cash</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const prepaid = r.amount_paid_cents ?? (r.status === "confirmed" ? r.deposit_cents : null);
              const bookingType: BookingType =
                r.booking_type === "full_trailer" ? "full_trailer" : "visit";
              return (
                <tr key={r.id}>
                  <td>
                    {r.visit_date}
                    <br />
                    <small>{r.visit_time}</small>
                  </td>
                  <td>
                    <strong>{r.customer_name}</strong>
                    <br />
                    <small>
                      <a href={`mailto:${r.customer_email}`}>{r.customer_email}</a>
                      <br />
                      <a href={`tel:${r.customer_phone}`}>{r.customer_phone}</a>
                    </small>
                  </td>
                  <td className="small">
                    <span className="fw-semibold d-block">{bookingTypeSummary(bookingType)}</span>
                    <span className="text-muted">
                      {r.payment_option === "full" ? "Paid full online" : "Deposit online"}
                    </span>
                    {r.quoted_total_cents != null && (
                      <div className="text-muted">Quoted: {usd(r.quoted_total_cents)}</div>
                    )}
                  </td>
                  <td style={{ maxWidth: 200 }}>
                    <div className="small">{r.property_address}</div>
                    {r.latitude != null && r.longitude != null && (
                      <div className="mt-1">
                        <span className="badge bg-info text-dark me-1">Pinned</span>
                        <a
                          href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="small"
                        >
                          Map
                        </a>
                      </div>
                    )}
                  </td>
                  <td>
                    <span
                      className={`badge ${r.status === "confirmed" ? "bg-success" : r.status === "pending_payment" ? "bg-warning text-dark" : "bg-secondary"}`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="small">{usd(prepaid)}</td>
                  <td style={{ minWidth: 200 }}>
                    {r.status !== "confirmed" ? (
                      <span className="text-muted small">Awaiting payment</span>
                    ) : (
                      <div className="d-flex flex-column gap-1 small">
                        <input
                          type="number"
                          min={0}
                          step={0.01}
                          className="form-control form-control-sm"
                          placeholder="Final service total USD"
                          value={
                            serviceTotals[r.id] ??
                            (r.job_price_cents != null ? (r.job_price_cents / 100).toFixed(2) : "")
                          }
                          onChange={(e) =>
                            setServiceTotals((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                        />
                        <button
                          type="button"
                          className="btn btn-outline-success btn-sm"
                          onClick={() => void saveServiceTotal(r.id)}
                        >
                          Update total &amp; deduct prepaid
                        </button>
                        {r.job_price_cents != null && (
                          <div className="mt-1">
                            <div>Service total: {usd(r.job_price_cents)}</div>
                            <div>Prepaid credit: {usd(r.credit_applied_cents)}</div>
                            <div>
                              <strong>Cash due: {usd(r.remaining_balance_cents)}</strong>
                            </div>
                          </div>
                        )}
                        {r.cash_collected_at ? (
                          <span className="badge bg-success">Cash collected / complete</span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => void collectCash(r.id)}
                          >
                            {((r.remaining_balance_cents ?? 0) > 0
                              ? "Mark cash collected"
                              : "Mark service complete")}
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && !error && (
              <tr>
                <td colSpan={7} className="text-center text-muted py-4">
                  No reservations yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
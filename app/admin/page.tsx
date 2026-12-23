"use client";

import { useCallback, useEffect, useState } from "react";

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
  deposit_cents: number;
  hired: boolean;
  job_price_cents: number | null;
  credit_applied_cents: number | null;
  remaining_balance_cents: number | null;
};

function usd(cents: number | null) {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

export default function AdminDashboardPage() {
  const [rows, setRows] = useState<Reservation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [jobPrices, setJobPrices] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/reservations");
    const data = await res.json();
    if (!res.ok) {
      setError(data.error ?? "Failed to load");
      return;
    }
    setRows(data.reservations ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markHired(id: string) {
    const jobPriceUsd = jobPrices[id];
    if (!jobPriceUsd) {
      alert("Enter the job price (USD) before marking as hired.");
      return;
    }
    const res = await fetch("/api/admin/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, hired: true, jobPriceUsd: Number(jobPriceUsd) }),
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

  return (
    <div className="container py-4">
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 className="h3 mb-0">Reservations</h1>
          <p className="text-muted small mb-0">Confirmed visits and $50 deposit credits</p>
        </div>
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => void logout()}>
          Log out
        </button>
      </div>

      {error && <div className="alert alert-warning">{error}</div>}

      <div className="table-responsive">
        <table className="table table-sm table-bordered align-middle">
          <thead className="table-light">
            <tr>
              <th>Date / time</th>
              <th>Customer</th>
              <th>Address</th>
              <th>Status</th>
              <th>Deposit</th>
              <th>Hired / balance</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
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
                <td style={{ maxWidth: 240 }}>
                  <div>{r.property_address}</div>
                  {r.latitude != null && r.longitude != null && (
                    <div className="mt-1">
                      <span className="badge bg-info text-dark me-1">Pinned on map</span>
                      <a
                        href={`https://www.google.com/maps?q=${r.latitude},${r.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="small"
                      >
                        {r.latitude.toFixed(5)}, {r.longitude.toFixed(5)}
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
                <td>{usd(r.deposit_cents)}</td>
                <td>
                  {r.hired ? (
                    <div className="small">
                      <div>Job: {usd(r.job_price_cents)}</div>
                      <div>Credit: {usd(r.credit_applied_cents)}</div>
                      <div>
                        <strong>Balance: {usd(r.remaining_balance_cents)}</strong>
                      </div>
                    </div>
                  ) : r.status === "confirmed" ? (
                    <div className="d-flex flex-column gap-1">
                      <input
                        type="number"
                        min={0}
                        step={0.01}
                        className="form-control form-control-sm"
                        placeholder="Job price USD"
                        value={jobPrices[r.id] ?? ""}
                        onChange={(e) =>
                          setJobPrices((prev) => ({ ...prev, [r.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-success btn-sm"
                        onClick={() => void markHired(r.id)}
                      >
                        Mark hired (apply deposit)
                      </button>
                    </div>
                  ) : (
                    <span className="text-muted small">Awaiting payment</span>
                  )}
                </td>
              </tr>
            ))}
            {rows.length === 0 && !error && (
              <tr>
                <td colSpan={6} className="text-center text-muted py-4">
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
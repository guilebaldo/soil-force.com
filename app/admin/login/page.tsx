"use client";

import { FormEvent, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/admin";
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const password = new FormData(e.currentTarget).get("password");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      router.push(next);
      router.refresh();
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Login failed");
    setLoading(false);
  }

  return (
    <form onSubmit={onSubmit} className="card p-4 shadow-sm" style={{ maxWidth: 400, width: "100%" }}>
      <h1 className="h4 mb-3">Soil Force — Staff login</h1>
      <p className="text-muted small">Reservations dashboard (team only).</p>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      <label className="form-label">Password</label>
      <input name="password" type="password" className="form-control mb-3" required autoComplete="current-password" />
      <button type="submit" className="btn btn-success w-100" disabled={loading}>
        {loading ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export default function AdminLoginPage() {
  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center bg-light p-3">
      <Suspense>
        <LoginForm />
      </Suspense>
      <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.3/dist/css/bootstrap.min.css" rel="stylesheet" />
    </div>
  );
}
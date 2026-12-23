"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

function SuccessContent() {
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<"loading" | "confirmed" | "pending" | "error">("loading");
  const [details, setDetails] = useState<{
    visitDate?: string;
    visitTime?: string;
    customerName?: string;
  }>({});

  useEffect(() => {
    if (!sessionId) {
      setState("error");
      return;
    }
    fetch(`/api/booking/session?session_id=${encodeURIComponent(sessionId)}`)
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setDetails({
          visitDate: data.visitDate,
          visitTime: data.visitTime,
          customerName: data.customerName,
        });
        setState(data.status === "confirmed" ? "confirmed" : "pending");
      })
      .catch(() => setState("error"));
  }, [sessionId]);

  return (
    <main className="container py-5 text-center" style={{ maxWidth: 560 }}>
      {state === "loading" && <p>Confirming your payment…</p>}
      {state === "confirmed" && (
        <>
          <i className="fas fa-circle-check fa-3x mb-3" style={{ color: "var(--green-mid)" }} />
          <h1 className="h2" style={{ fontFamily: "Playfair Display, serif", color: "var(--green-deep)" }}>
            Visit confirmed
          </h1>
          <p>
            Thanks{details.customerName ? `, ${details.customerName}` : ""}! Your deposit was received and your visit
            is booked for{" "}
            <strong>
              {details.visitDate} at {details.visitTime}
            </strong>
            .
          </p>
          <p className="text-muted">
            If you hire Soil Force for the work, your visit deposit will be credited toward your project total.
          </p>
          <a href="/" className="btn btn-success rounded-pill px-4">
            Back to home
          </a>
        </>
      )}
      {state === "pending" && (
        <>
          <h1 className="h4">Payment processing</h1>
          <p>We are waiting for payment confirmation. Refresh this page in a moment.</p>
        </>
      )}
      {state === "error" && (
        <>
          <h1 className="h4">Could not verify booking</h1>
          <p>
            Call us at <a href="tel:+17262343062">(726) 234-3062</a> if you were charged and do not see a confirmation.
          </p>
        </>
      )}
    </main>
  );
}

export default function BookSuccessPage() {
  return (
    <Suspense fallback={<main className="container py-5">Loading…</main>}>
      <SuccessContent />
    </Suspense>
  );
}
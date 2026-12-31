"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { bookingTypeLabel, bookingTypeSummary, FULL_TRAILER_VOLUME_LABEL } from "@/lib/booking-types";
import type { BookingType } from "@/lib/booking-types";
import { trackPurchase } from "@/lib/analytics";
import { BookSiteNav } from "../BookSiteNav";

function formatUsd(cents: number) {
  return `$${(cents / 100).toFixed(2)}`;
}

function SuccessContent() {
  const params = useSearchParams();
  const sessionId = params.get("session_id");
  const [state, setState] = useState<"loading" | "confirmed" | "pending" | "error">("loading");
  const [details, setDetails] = useState<{
    visitDate?: string;
    visitTime?: string;
    customerName?: string;
    amountPaidCents?: number;
    bookingType?: string;
    paymentOption?: string;
    reservationId?: string;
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
          amountPaidCents: data.amountPaidCents ?? data.depositCents,
          bookingType: data.bookingType,
          paymentOption: data.paymentOption,
          reservationId: data.reservationId,
        });
        setState(data.status === "confirmed" ? "confirmed" : "pending");
      })
      .catch(() => setState("error"));
  }, [sessionId]);

  useEffect(() => {
    if (state !== "confirmed" || !sessionId) return;
    const reservationId = details.reservationId ?? sessionId;
    const storageKey = `sf_ga_purchase_${reservationId}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(storageKey)) return;

    const cents = details.amountPaidCents;
    if (cents == null) return;

    const bookingType: BookingType =
      details.bookingType === "full_trailer" ? "full_trailer" : "visit";

    trackPurchase({
      transactionId: reservationId,
      bookingType,
      valueUsd: cents / 100,
    });
    sessionStorage.setItem(storageKey, "1");
  }, [state, sessionId, details]);

  const bookingType: BookingType =
    details.bookingType === "full_trailer" ? "full_trailer" : "visit";
  const prepaid = details.amountPaidCents;

  return (
    <>
      <BookSiteNav />
      <main className="container py-5 text-center min-w-0 book-main" style={{ maxWidth: 560 }}>
      {state === "loading" && <p>Confirming your payment…</p>}
      {state === "confirmed" && (
        <>
          <i className="fas fa-circle-check fa-3x mb-3" style={{ color: "var(--green-mid)" }} />
          <h1 className="h2" style={{ fontFamily: "Playfair Display, serif", color: "var(--green-deep)" }}>
            Appointment confirmed
          </h1>
          <p>
            Thanks{details.customerName ? `, ${details.customerName}` : ""}!{" "}
            {prepaid != null ? (
              <>
                We received your online payment of <strong>{formatUsd(prepaid)}</strong>.
              </>
            ) : (
              <>Your payment was received.</>
            )}{" "}
            Your{" "}
            <strong>
              {bookingType === "full_trailer"
                ? bookingTypeSummary(bookingType).toLowerCase()
                : bookingTypeLabel(bookingType).toLowerCase()}
            </strong>{" "}
            is booked for{" "}
            <strong>
              {details.visitDate} at {details.visitTime}
            </strong>{" "}
            (15-minute appointment slot).
          </p>
          <p className="text-muted">
            {details.paymentOption === "full" ? (
              <>
                You paid in full online for this {FULL_TRAILER_VOLUME_LABEL} Full Trailer Load. We will see you at
                the scheduled time.
              </>
            ) : (
              <>
                Your prepaid amount will be <strong>deducted from the cash payment</strong> when service is
                completed. You pay any remaining balance in cash on site.
              </>
            )}
          </p>
          <p className="mb-3">
            <a href="/my-bookings">View or manage your bookings</a> with the email you used at checkout.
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
    </>
  );
}

export default function BookSuccessPage() {
  return (
    <Suspense fallback={<main className="container py-5">Loading…</main>}>
      <SuccessContent />
    </Suspense>
  );
}
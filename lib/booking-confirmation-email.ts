import type { Reservation } from "./db";
import { BUSINESS_TIMEZONE } from "./config";
import { bookingTypeSummary } from "./booking-types";
import type { BookingType } from "./booking-types";

function usd(cents: number | null | undefined): string {
  if (cents == null) return "—";
  return `$${(cents / 100).toFixed(2)}`;
}

function formatVisitDate(dateStr: string): string {
  return new Date(`${dateStr}T12:00:00`).toLocaleDateString("en-US", {
    timeZone: BUSINESS_TIMEZONE,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function buildBookingConfirmationEmail(input: {
  reservation: Reservation;
  portalMagicUrl: string;
}): { subject: string; html: string; text: string } {
  const r = input.reservation;
  const type: BookingType =
    r.booking_type === "full_trailer" ? "full_trailer" : "visit";
  const prepaid = r.amount_paid_cents ?? r.deposit_cents;
  const cashDue = r.remaining_balance_cents;
  const mapLink =
    r.latitude != null && r.longitude != null
      ? `https://www.google.com/maps?q=${r.latitude},${r.longitude}`
      : null;

  const visitLine = `${formatVisitDate(r.visit_date)} at ${r.visit_time} (${BUSINESS_TIMEZONE})`;

  let cashSection: string;
  if (r.payment_option === "full" && type === "full_trailer") {
    cashSection = `You paid in full online for this ${bookingTypeSummary(type)}.`;
  } else if (cashDue != null && cashDue > 0) {
    cashSection = `Amount paid online: ${usd(prepaid)}. Estimated cash due at completion: ${usd(cashDue)} (prepaid amount deducted from final total).`;
  } else {
    cashSection = `Amount paid online: ${usd(prepaid)}. This prepaid amount will be deducted from your cash payment when service is completed.`;
  }

  const subject = `Soil Force appointment confirmed — ${r.visit_date} ${r.visit_time}`;

  const text = [
    `Hi ${r.customer_name},`,
    ``,
    `Your Soil Force appointment is confirmed.`,
    ``,
    `When: ${visitLine}`,
    `Service: ${bookingTypeSummary(type)}`,
    cashSection,
    `Property: ${r.property_address}`,
    mapLink ? `Map pin: ${mapLink}` : "",
    ``,
    `Questions? Call (726) 234-3062.`,
    ``,
    `View your bookings (one-click sign-in):`,
    input.portalMagicUrl,
    ``,
    `— Soil Force`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `
<div style="font-family:system-ui,sans-serif;color:#2e3a2e;max-width:560px;line-height:1.55">
  <p>Hi ${escapeHtml(r.customer_name)},</p>
  <p><strong>Your Soil Force appointment is confirmed.</strong></p>
  <ul style="padding-left:1.1rem">
    <li><strong>When:</strong> ${escapeHtml(visitLine)}</li>
    <li><strong>Service:</strong> ${escapeHtml(bookingTypeSummary(type))}</li>
    <li><strong>Payment:</strong> ${escapeHtml(cashSection)}</li>
    <li><strong>Property:</strong> ${escapeHtml(r.property_address)}${
      mapLink
        ? ` — <a href="${escapeHtml(mapLink)}">Open map pin</a>`
        : ""
    }</li>
  </ul>
  <p>Questions? Call <a href="tel:+17262343062">(726) 234-3062</a>.</p>
  <p style="margin:24px 0">
    <a href="${escapeHtml(input.portalMagicUrl)}" style="background:#2d7a4f;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">View my bookings</a>
  </p>
  <p style="font-size:12px;color:#6b7a6b">Soil Force · San Antonio, TX</p>
</div>`;

  return { subject, html, text };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
import { sendEmail } from "./email";

export async function sendCustomerAccessEmail(input: {
  to: string;
  magicUrl: string;
  code: string;
}) {
  const subject = "Your Soil Force bookings sign-in link";
  const text = [
    "Sign in to view your Soil Force appointments:",
    "",
    `Magic link (single use, expires in 15 minutes):`,
    input.magicUrl,
    "",
    `Or enter this code on the My Bookings page: ${input.code}`,
    "",
    "If you didn't request this, you can ignore this email.",
    "",
    "Soil Force · (726) 234-3062",
  ].join("\n");

  const html = `
<div style="font-family:system-ui,sans-serif;color:#2e3a2e;max-width:520px;line-height:1.55">
  <p>Sign in to view your Soil Force appointments.</p>
  <p style="margin:20px 0">
    <a href="${escapeHtml(input.magicUrl)}" style="background:#2d7a4f;color:#fff;padding:12px 20px;border-radius:999px;text-decoration:none;font-weight:600">Open my bookings</a>
  </p>
  <p>Or enter this 6-digit code on the <strong>My Bookings</strong> page (expires in 15 minutes):</p>
  <p style="font-size:28px;font-weight:700;letter-spacing:0.2em">${escapeHtml(input.code)}</p>
  <p style="font-size:12px;color:#6b7a6b">If you didn't request this, you can ignore this email.</p>
</div>`;

  return sendEmail({ to: input.to, subject, html, text });
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}
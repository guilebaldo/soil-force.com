import {
  claimConfirmationEmailSend,
  clearConfirmationEmailClaim,
  getReservationById,
} from "./db";
import { buildBookingConfirmationEmail } from "./booking-confirmation-email";
import { sendEmail } from "./email";
import { createConfirmationPortalMagicLink } from "./customer-tokens";

export async function trySendBookingConfirmationEmail(
  reservationId: string
): Promise<void> {
  const reservation = await getReservationById(reservationId);
  if (!reservation || reservation.status !== "confirmed") return;
  if (reservation.confirmation_email_sent_at) return;

  const claimed = await claimConfirmationEmailSend(reservationId);
  if (!claimed) return;

  const portalMagicUrl = await createConfirmationPortalMagicLink(
    claimed.customer_email
  );
  const { subject, html, text } = buildBookingConfirmationEmail({
    reservation: claimed,
    portalMagicUrl,
  });

  const result = await sendEmail({
    to: claimed.customer_email,
    subject,
    html,
    text,
  });

  if (!result.sent) {
    await clearConfirmationEmailClaim(reservationId);
    console.warn(
      "[booking-confirmation] email not sent for",
      reservationId,
      result
    );
  }
}
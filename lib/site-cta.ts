export const CHAT_PREFILL_MESSAGE =
  "Hi Soil Force! I'd like more information about your lawn care services.";

export const SOIL_FORCE_SMS_NUMBER = "+17262343062";

export const WHATSAPP_CHAT_URL = `https://wa.me/17262343062?text=${encodeURIComponent(
  CHAT_PREFILL_MESSAGE
)}`;

/** Works on iOS and Android for prefilled SMS / iMessage. */
export const SMS_CHAT_URL = `sms:${SOIL_FORCE_SMS_NUMBER}?body=${encodeURIComponent(
  CHAT_PREFILL_MESSAGE
)}`;
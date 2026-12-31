export {};

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    sfAnalytics?: {
      chatOpen: () => void;
      generateLead: (method: "whatsapp" | "sms") => void;
      bookVisitClick: (location: string) => void;
    };
  }
}
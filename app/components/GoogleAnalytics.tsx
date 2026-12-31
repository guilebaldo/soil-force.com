"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { getGaMeasurementId } from "@/lib/analytics";

export function GoogleAnalytics() {
  const gaId = getGaMeasurementId();
  const pathname = usePathname() ?? "";

  if (!gaId || pathname.startsWith("/admin")) {
    return null;
  }

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="sf-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', '${gaId}');
        `}
      </Script>
    </>
  );
}
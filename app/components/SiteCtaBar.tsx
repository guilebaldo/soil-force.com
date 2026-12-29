"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { WHATSAPP_CHAT_URL } from "@/lib/site-cta";

export function SiteCtaBar() {
  const pathname = usePathname() ?? "";

  const hideAll = pathname.startsWith("/admin");
  const hideBook = pathname === "/book" || pathname.startsWith("/book/");

  useEffect(() => {
    document.body.classList.toggle("sf-has-site-cta", !hideAll);
    document.body.classList.toggle("sf-book-page", !hideAll && hideBook);
    return () => {
      document.body.classList.remove("sf-has-site-cta", "sf-book-page");
    };
  }, [hideAll, hideBook]);

  if (hideAll) return null;

  return (
    <aside
      className={`sf-site-cta${hideBook ? " sf-site-cta--chat-only" : ""}`}
      aria-label="Quick actions"
    >
      <div className="sf-site-cta-inner">
        <a
          className="sf-site-cta-btn sf-site-cta-whatsapp"
          href={WHATSAPP_CHAT_URL}
          target="_blank"
          rel="noopener noreferrer"
        >
          <i className="fab fa-whatsapp" aria-hidden />
          Chat with us
        </a>
        {!hideBook && (
          <a className="sf-site-cta-btn sf-site-cta-book" href="/book">
            <i className="fas fa-calendar-check" aria-hidden />
            Book a visit
          </a>
        )}
      </div>
    </aside>
  );
}
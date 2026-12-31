"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { trackBookVisitClick } from "@/lib/analytics";

function inferBookLocation(anchor: HTMLAnchorElement): string {
  return (
    anchor.getAttribute("data-sf-book-location") ??
    (anchor.closest(".hero-ctas") ? "hero" : undefined) ??
    (anchor.closest("nav, .navbar") ? "nav" : undefined) ??
    (anchor.closest("footer") ? "footer" : undefined) ??
    "page"
  );
}

function isBookHref(href: string | null): boolean {
  if (!href) return false;
  if (href === "/book") return true;
  try {
    const path = href.startsWith("/") ? href : new URL(href, window.location.origin).pathname;
    return path === "/book";
  } catch {
    return href.includes("/book");
  }
}

export function BookVisitClickTracker() {
  const pathname = usePathname() ?? "";

  useEffect(() => {
    if (pathname.startsWith("/admin")) return;

    function onClick(e: MouseEvent) {
      const anchor = (e.target as Element | null)?.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (!isBookHref(anchor.getAttribute("href"))) return;
      trackBookVisitClick(inferBookLocation(anchor));
    }

    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [pathname]);

  return null;
}
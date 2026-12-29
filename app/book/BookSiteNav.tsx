import { WHATSAPP_CHAT_URL } from "@/lib/site-cta";

export function BookSiteNav() {
  return (
    <nav
      className="navbar navbar-expand-lg border-bottom book-nav"
      style={{ borderColor: "var(--green-mid)" }}
    >
      <div className="container py-2 min-w-0">
        <a className="navbar-brand site-nav-brand" href="/">
          <img
            src="/images/logo.png"
            alt="Soil Force"
            className="site-nav-logo"
            width={120}
            height={40}
          />
        </a>
        <div className="ms-auto d-flex flex-wrap gap-2 gap-sm-3 align-items-center">
          <a href="/my-bookings">My Bookings</a>
          <a href="/">Home</a>
          <a
            href={WHATSAPP_CHAT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-success rounded-pill px-3"
          >
            <i className="fab fa-whatsapp me-1" aria-hidden />
            Chat
          </a>
          <span className="small text-muted d-none d-md-inline" title="We may not answer unknown callers">
            (726) 234-3062
          </span>
        </div>
      </div>
    </nav>
  );
}
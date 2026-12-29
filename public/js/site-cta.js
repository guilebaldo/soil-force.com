(function () {
  var WHATSAPP_URL =
    "https://wa.me/17262343062?text=" +
    encodeURIComponent(
      "Hi Soil Force! I'd like more information about your lawn care services."
    );

  function isBookPath() {
    var p = window.location.pathname || "";
    return p === "/book" || p.startsWith("/book/");
  }

  function isAdminPath() {
    var p = window.location.pathname || "";
    return p.startsWith("/admin");
  }

  function updateCopyrightYears() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll(".sf-copyright-year").forEach(function (el) {
      el.textContent = year;
    });
  }

  function mountCtaBar() {
    if (isAdminPath() || document.querySelector(".sf-site-cta")) return;

    document.body.classList.add("sf-has-site-cta");
    if (isBookPath()) {
      document.body.classList.add("sf-book-page");
    }

    var wrap = document.createElement("aside");
    wrap.className = "sf-site-cta" + (isBookPath() ? " sf-site-cta--chat-only" : "");
    wrap.setAttribute("aria-label", "Quick actions");

    var inner = document.createElement("div");
    inner.className = "sf-site-cta-inner";

    var chat = document.createElement("a");
    chat.className = "sf-site-cta-btn sf-site-cta-whatsapp";
    chat.href = WHATSAPP_URL;
    chat.target = "_blank";
    chat.rel = "noopener noreferrer";
    chat.innerHTML = '<i class="fab fa-whatsapp" aria-hidden="true"></i> Chat with us';

    inner.appendChild(chat);

    if (!isBookPath()) {
      var book = document.createElement("a");
      book.className = "sf-site-cta-btn sf-site-cta-book";
      book.href = "/book";
      book.innerHTML = '<i class="fas fa-calendar-check" aria-hidden="true"></i> Book a visit';
      inner.appendChild(book);
    }

    wrap.appendChild(inner);
    document.body.appendChild(wrap);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      updateCopyrightYears();
      mountCtaBar();
    });
  } else {
    updateCopyrightYears();
    mountCtaBar();
  }
})();
(function () {
  function gtagSafe() {
    if (typeof window.gtag === "function") {
      window.gtag.apply(window, arguments);
    }
  }

  function trackEvent(name, params) {
    gtagSafe("event", name, params || {});
  }

  window.sfAnalytics = {
    chatOpen: function () {
      trackEvent("chat_open");
    },
    generateLead: function (method) {
      trackEvent("generate_lead", { method: method });
    },
    bookVisitClick: function (location) {
      trackEvent("book_visit_click", { location: location });
    },
  };

  function inferBookLocation(anchor) {
    var explicit = anchor.getAttribute("data-sf-book-location");
    if (explicit) return explicit;
    if (anchor.closest(".hero-ctas")) return "hero";
    if (anchor.closest(".navbar, nav")) return "nav";
    if (anchor.closest("footer")) return "footer";
    if (anchor.closest(".alert")) return "banner";
    return "page";
  }

  function isBookHref(href) {
    if (!href) return false;
    try {
      var path = href.charAt(0) === "/" ? href : new URL(href, window.location.origin).pathname;
      return path === "/book" || path.endsWith("/book");
    } catch (e) {
      return href.indexOf("/book") !== -1;
    }
  }

  document.addEventListener("click", function (e) {
    var wa = e.target.closest(".sf-chat-channel-whatsapp");
    if (wa) {
      window.sfAnalytics.generateLead("whatsapp");
      return;
    }
    var sms = e.target.closest(".sf-chat-channel-sms");
    if (sms) {
      window.sfAnalytics.generateLead("sms");
      return;
    }

    var book = e.target.closest("a[href]");
    if (book && isBookHref(book.getAttribute("href"))) {
      window.sfAnalytics.bookVisitClick(inferBookLocation(book));
    }
  });
})();
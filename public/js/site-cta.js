(function () {
  var PREFILL =
    "Hi Soil Force! I'd like more information about your lawn care services.";
  var WHATSAPP_URL =
    "https://wa.me/17262343062?text=" + encodeURIComponent(PREFILL);
  var SMS_URL =
    "sms:+17262343062?body=" + encodeURIComponent(PREFILL);

  function updateCopyrightYears() {
    var year = String(new Date().getFullYear());
    document.querySelectorAll(".sf-copyright-year").forEach(function (el) {
      el.textContent = year;
    });
  }

  function ensureChatDialog() {
    var existing = document.getElementById("sf-chat-dialog");
    if (existing) return existing;

    var dialog = document.createElement("dialog");
    dialog.id = "sf-chat-dialog";
    dialog.className = "sf-chat-dialog";
    dialog.setAttribute("aria-labelledby", "sf-chat-dialog-title");
    dialog.innerHTML =
      '<div class="sf-chat-dialog-panel">' +
      '<h2 id="sf-chat-dialog-title">Chat with us</h2>' +
      "<p>Pick WhatsApp or a text message — we may not answer calls from unknown numbers.</p>" +
      '<div class="sf-chat-dialog-actions">' +
      '<a class="sf-chat-channel-btn sf-chat-channel-whatsapp" href="' +
      WHATSAPP_URL +
      '" target="_blank" rel="noopener noreferrer">' +
      '<i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp</a>' +
      '<a class="sf-chat-channel-btn sf-chat-channel-sms" href="' +
      SMS_URL +
      '">' +
      '<i class="fas fa-comment-dots" aria-hidden="true"></i> Text us</a>' +
      "</div>" +
      '<button type="button" class="sf-chat-dialog-close" data-sf-chat-close>Cancel</button>' +
      "</div>";

    document.body.appendChild(dialog);

    dialog.addEventListener("click", function (e) {
      if (e.target === dialog) dialog.close();
    });
    dialog.addEventListener("cancel", function () {
      dialog.close();
    });
    dialog.querySelector("[data-sf-chat-close]").addEventListener("click", function () {
      dialog.close();
    });

    return dialog;
  }

  function openChatChooser() {
    if (window.sfAnalytics && window.sfAnalytics.chatOpen) {
      window.sfAnalytics.chatOpen();
    }
    ensureChatDialog().showModal();
  }

  function bindChatTriggers() {
    document.addEventListener("click", function (e) {
      var trigger = e.target.closest("[data-sf-chat-trigger]");
      if (!trigger) return;
      e.preventDefault();
      openChatChooser();
    });
  }

  function init() {
    updateCopyrightYears();
    bindChatTriggers();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  window.sfOpenChatChooser = openChatChooser;
})();
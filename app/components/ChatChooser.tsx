"use client";

import { useEffect, useId, useRef } from "react";
import { trackChatOpen, trackGenerateLead } from "@/lib/analytics";
import { SMS_CHAT_URL, WHATSAPP_CHAT_URL } from "@/lib/site-cta";

export function openChatChooser(): void {
  trackChatOpen();
  const dialog = document.getElementById("sf-chat-dialog");
  if (dialog instanceof HTMLDialogElement) dialog.showModal();
}

export function ChatChooserRoot() {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const year = String(new Date().getFullYear());
    document.querySelectorAll(".sf-copyright-year").forEach((el) => {
      el.textContent = year;
    });
  }, []);

  return (
    <dialog
      ref={dialogRef}
      id="sf-chat-dialog"
      className="sf-chat-dialog"
      aria-labelledby={titleId}
      onClick={(e) => {
        if (e.target === dialogRef.current) dialogRef.current?.close();
      }}
    >
      <div className="sf-chat-dialog-panel">
        <h2 id={titleId}>Chat with us</h2>
        <p>Pick WhatsApp or a text message — we may not answer calls from unknown numbers.</p>
        <div className="sf-chat-dialog-actions">
          <a
            className="sf-chat-channel-btn sf-chat-channel-whatsapp"
            href={WHATSAPP_CHAT_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackGenerateLead("whatsapp")}
          >
            <i className="fab fa-whatsapp" aria-hidden />
            WhatsApp
          </a>
          <a
            className="sf-chat-channel-btn sf-chat-channel-sms"
            href={SMS_CHAT_URL}
            onClick={() => trackGenerateLead("sms")}
          >
            <i className="fas fa-comment-dots" aria-hidden />
            Text us
          </a>
        </div>
        <button type="button" className="sf-chat-dialog-close" onClick={() => dialogRef.current?.close()}>
          Cancel
        </button>
      </div>
    </dialog>
  );
}

export function ChatWithUsButton({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <button type="button" className={className} onClick={() => openChatChooser()}>
      {children ?? (
        <>
          <i className="fas fa-comments me-1" aria-hidden />
          Chat
        </>
      )}
    </button>
  );
}
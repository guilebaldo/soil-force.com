import type { Metadata } from "next";
import { ChatChooserRoot } from "./components/ChatChooser";
import { BookVisitClickTracker } from "./components/BookVisitClickTracker";
import { GoogleAnalytics } from "./components/GoogleAnalytics";
import "./globals.css";

export const metadata: Metadata = {
  title: "Soil Force | Organic Lawn Care San Antonio",
  description:
    "Professional organic compost, lawn leveling, aeration and fertilization in San Antonio.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="sf-root">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.0/css/all.min.css"
        />
      </head>
      <body style={{ margin: 0 }} className="sf-root">
        <GoogleAnalytics />
        <BookVisitClickTracker />
        {children}
        <ChatChooserRoot />
      </body>
    </html>
  );
}
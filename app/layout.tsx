import type { Metadata } from "next";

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
    <html lang="en">
      <body style={{ margin: 0 }}>{children}</body>
    </html>
  );
}
import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Iniya Enterprises Tracker",
  description:
    "Mobile-first project financial tracker for Iniya Enterprises. Entries are stored in the company workbook.",
  icons: { icon: "/iniya-logo.png", apple: "/iniya-logo.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#14577a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}

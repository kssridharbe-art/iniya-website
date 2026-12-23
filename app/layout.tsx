import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Iniya Enterprises Tracker",
  description:
    "Mobile-first project financial tracker for Iniya Enterprises. Entries are stored in the company workbook.",
  applicationName: "Iniya Enterprises Tracker",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Iniya",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#090d16",
};

/**
 * Chrome fires `beforeinstallprompt` once, and it can land before React
 * hydrates. Capture it in the head, before any bundle runs, so the install
 * button can still use it.
 */
const INSTALL_CAPTURE = `
(function () {
  window.__installPrompt = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    window.__installPrompt = e;
    window.dispatchEvent(new Event("installprompt-ready"));
  });
  window.addEventListener("appinstalled", function () {
    window.__installPrompt = null;
  });
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(function () {});
  }
})();
`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE }} />
      </head>
      <body>{children}</body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Inter } from "next/font/google";
import "./globals.css";
import "@/styles/app.css";

// Modern font loading: next/font downloads Inter at build time and serves it
// from the app's own origin (no render-blocking third-party <link> request),
// while keeping `display: swap` exactly like the original page.
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "TradeHub — Trade Crypto, Stocks & Forex",
    template: "%s — TradeHub",
  },
  description:
    "Trade crypto, stocks, and forex on one professional platform with real-time data, powerful tools, and secure execution.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body>{children}</body>
    </html>
  );
}

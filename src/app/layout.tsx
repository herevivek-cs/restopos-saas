import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "RestoPOS Cloud — Restaurant POS, KOT & Menu SaaS",
  description: "Launch your restaurant billing, KOT, menu builder, and GST POS in 60 seconds.",
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

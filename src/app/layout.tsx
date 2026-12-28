import type { Metadata, Viewport } from "next";
import { jakarta, playfair } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "FeedStudio — Technical Spike Fase 0",
  description:
    "Validasi rendering 1080x1350, web font, export PNG/ZIP sekuensial, dan Web Share API di iOS Safari.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${jakarta.variable} ${playfair.variable} h-full antialiased`}
    >
      <body className="min-h-dvh bg-neutral-950 text-neutral-100 font-sans">
        {children}
      </body>
    </html>
  );
}

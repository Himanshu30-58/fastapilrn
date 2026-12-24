import type { Metadata, Viewport } from "next";
import { SnowField } from "@/components/SnowField";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lobby Slot Tracker",
  description: "Track daily lobby slots sold, remarks, and profit by date (IST).",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#050507",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="relative min-h-screen bg-[#040406] text-zinc-100 selection:bg-indigo-500/40 selection:text-white">
        <SnowField />
        <div className="relative z-10">{children}</div>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://hindsightplay.com"),
  title: "Hindsight — a daily guess-the-year game",
  description:
    "Guess the year. Bet on yourself. A new puzzle every day.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Hindsight",
    description: "Guess the year. Bet on yourself.",
    url: "https://hindsightplay.com",
    siteName: "Hindsight",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f2e7",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}

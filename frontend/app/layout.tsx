import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export const metadata: Metadata = {
  title: "ShowBook — Movies, Events & Live Shows",
  description:
    "Book movie tickets, concerts, comedy shows, and live events with real-time seat locking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="min-h-full flex flex-col bg-[#f5f5f7] text-[#111827] selection:bg-[#f84464] selection:text-white">
        {children}
      </body>
    </html>
  );
}

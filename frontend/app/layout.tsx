import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'ShowBook — Event Ticketing & Seat-Locking Platform',
  description: 'Microservices Event Ticketing with Valkey Seat Locks and Kafka Payment Sagas',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[#fffefb] font-sans text-[#201515] antialiased selection:bg-[#ff4f00] selection:text-[#fffefb]">
        {children}
      </body>
    </html>
  );
}

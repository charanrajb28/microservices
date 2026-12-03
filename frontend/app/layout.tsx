import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ShowBook — Movies & Live Show Ticketing',
  description: 'Book movie and live event seats with real-time seat locking',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fffefb] font-sans text-[#201515] antialiased selection:bg-[#ff4f00] selection:text-[#fffefb]">
        {children}
      </body>
    </html>
  );
}

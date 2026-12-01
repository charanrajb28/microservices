import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'College Library Management Platform',
  description: 'Distributed Microservices College Library Platform',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}

'use client';

import Link from 'next/link';
import { Card } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#fafafa] text-black">
      <nav className="border-b border-[#eaeaea] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center border border-black bg-black text-[10px] font-extrabold tracking-tight text-white">
              CL<span className="text-[#0070f3]">.</span>
            </div>
            <span className="text-xs font-bold tracking-[-0.02em] text-black">CampusLib</span>
          </div>
          <Link
            href="/login"
            className="border border-black bg-black px-3.5 py-1.5 text-[11px] font-semibold tracking-[-0.01em] text-white transition-colors hover:bg-neutral-800"
          >
            Sign In
          </Link>
        </div>
      </nav>

      <main className="mx-auto max-w-5xl px-5 py-14">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-block border border-[#0070f3] bg-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0070f3]">
            Microservices • PostgreSQL, Kafka &amp; Valkey
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-[-0.045em] leading-[1.06] text-black sm:text-5xl">
            College Library Management Platform
          </h1>
          <p className="mx-auto mt-3.5 max-w-xl text-sm leading-relaxed tracking-[-0.015em] text-neutral-600">
            Search physical holdings, issue and return copies, manage reservation queues, track
            fines, and monitor library circulation in real time.
          </p>
          <div className="mt-7 flex justify-center gap-3">
            <Link
              href="/login"
              className="border border-black bg-black px-5 py-2 text-xs font-semibold tracking-[-0.015em] text-white transition-colors hover:bg-neutral-800"
            >
              Sign In to Dashboard
            </Link>
          </div>
        </div>

        <div className="mt-14 grid gap-4 md:grid-cols-3">
          <Card className="p-4 transition-colors hover:border-black">
            <p className="text-[10px] font-bold tracking-[0.06em] text-[#0070f3]">01</p>
            <h3 className="mt-2 text-sm font-bold tracking-[-0.025em] text-black">
              Catalog &amp; Physical Copies
            </h3>
            <p className="mt-1 text-xs leading-relaxed tracking-[-0.01em] text-neutral-600">
              Title metadata separated from barcoded physical copies with unique accession numbers.
            </p>
          </Card>
          <Card className="p-4 transition-colors hover:border-black">
            <p className="text-[10px] font-bold tracking-[0.06em] text-[#0070f3]">02</p>
            <h3 className="mt-2 text-sm font-bold tracking-[-0.025em] text-black">
              Event-Driven Queues
            </h3>
            <p className="mt-1 text-xs leading-relaxed tracking-[-0.01em] text-neutral-600">
              Kafka-powered reservation promotions, fine calculations, and instant notifications.
            </p>
          </Card>
          <Card className="p-4 transition-colors hover:border-black">
            <p className="text-[10px] font-bold tracking-[0.06em] text-[#0070f3]">03</p>
            <h3 className="mt-2 text-sm font-bold tracking-[-0.025em] text-black">
              Role-Based Portals
            </h3>
            <p className="mt-1 text-xs leading-relaxed tracking-[-0.01em] text-neutral-600">
              Dedicated dashboards for Students, Faculty, Librarians, and Administrators.
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

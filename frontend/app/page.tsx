'use client';

import Link from 'next/link';
import { Card } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-black">
      <nav className="border-b border-black bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center border border-black bg-black text-xs font-extrabold tracking-widest text-white">
              CL
            </div>
            <span className="text-base font-bold uppercase tracking-[0.08em] text-black">
              CampusLib
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="border border-black bg-black px-5 py-2 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-colors hover:bg-neutral-800"
            >
              Sign In
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block border border-black px-3 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-black">
            Distributed Microservices • PostgreSQL, Kafka &amp; Valkey
          </span>
          <h1 className="mt-6 text-4xl font-extrabold tracking-[-0.03em] leading-[1.08] text-black sm:text-6xl">
            College Library Management Platform
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-neutral-600 sm:text-lg">
            Search physical holdings, issue and return copies, manage reservation queues, track
            fines, and monitor library circulation in real time.
          </p>
          <div className="mt-10 flex flex-wrap justify-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center border border-black bg-black px-8 py-3.5 text-xs font-semibold uppercase tracking-[0.1em] text-white transition-colors hover:bg-neutral-800"
            >
              Sign In to Dashboard
            </Link>
          </div>
        </div>

        <div className="mt-20 grid gap-6 md:grid-cols-3">
          <Card className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">01</p>
            <h3 className="mt-3 text-lg font-bold tracking-tight text-black">
              Catalog &amp; Physical Copies
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Title metadata separated from barcoded physical copies with unique accession numbers.
            </p>
          </Card>
          <Card className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">02</p>
            <h3 className="mt-3 text-lg font-bold tracking-tight text-black">
              Event-Driven Queues
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Kafka-powered reservation promotions, fine calculations, and instant notifications.
            </p>
          </Card>
          <Card className="p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-neutral-500">03</p>
            <h3 className="mt-3 text-lg font-bold tracking-tight text-black">
              Role-Based Portals
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              Dedicated dashboards for Students, Faculty, Librarians, and Administrators.
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

'use client';

import Link from 'next/link';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* Utility Bar */}
      <div className="bg-[#f5f5f5] text-xs font-medium text-[#111111]">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-6 sm:px-10">
          <span>College Library Platform</span>
          <span className="text-[#707072]">Distributed Microservices • PostgreSQL, Kafka &amp; Valkey</span>
        </div>
      </div>

      {/* Primary Nav */}
      <nav className="sticky top-0 z-20 bg-white shadow-[inset_0_-1px_0_#e5e5e5]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6 sm:px-10">
          <span className="font-display text-2xl uppercase leading-none tracking-tight text-[#111111]">
            CAMPUSLIB
          </span>
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-full bg-[#111111] px-6 py-2.5 text-sm font-medium leading-none text-white transition-colors hover:bg-[#39393b]"
          >
            Sign In
          </Link>
        </div>
      </nav>

      {/* Campaign Hero Tile */}
      <section className="mx-auto max-w-[1440px] px-6 pt-6 sm:px-10">
        <div className="rounded-none bg-[#111111] px-8 py-16 text-white sm:px-14 sm:py-24">
          <p className="text-xs font-medium uppercase tracking-widest text-[#9e9ea0]">
            Academic Circulation &amp; Catalog
          </p>
          <h1 className="mt-4 max-w-4xl font-display text-6xl uppercase leading-[0.9] text-white sm:text-8xl">
            EVERY BOOK. EVERY COPY. IN MOTION.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-relaxed text-[#cacacb]">
            Search physical holdings, issue and return copies, manage reservation queues, track
            fines, and monitor library circulation in real time.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-full bg-white px-8 py-3.5 text-base font-medium leading-none text-[#111111] transition-colors hover:bg-[#f5f5f5]"
            >
              Sign In to Portal
            </Link>
          </div>
        </div>
      </section>

      {/* Editorial Feature Grid */}
      <section className="mx-auto max-w-[1440px] px-6 py-12 sm:px-10">
        <h2 className="text-[32px] font-medium leading-[1.2] text-[#111111]">
          Platform Architecture
        </h2>
        <div className="mt-6 grid gap-3 md:grid-cols-3">
          <div className="rounded-none bg-[#f5f5f5] p-8">
            <p className="text-xs font-medium text-[#707072]">01 / Inventory</p>
            <h3 className="mt-3 text-2xl font-medium leading-[1.2] text-[#111111]">
              Catalog &amp; Physical Copies
            </h3>
            <p className="mt-2 text-base leading-normal text-[#39393b]">
              Title metadata separated from barcoded physical copies with unique accession numbers.
            </p>
          </div>
          <div className="rounded-none bg-[#f5f5f5] p-8">
            <p className="text-xs font-medium text-[#707072]">02 / Events</p>
            <h3 className="mt-3 text-2xl font-medium leading-[1.2] text-[#111111]">
              Event-Driven Queues
            </h3>
            <p className="mt-2 text-base leading-normal text-[#39393b]">
              Kafka-powered reservation promotions, fine calculations, and instant notifications.
            </p>
          </div>
          <div className="rounded-none bg-[#f5f5f5] p-8">
            <p className="text-xs font-medium text-[#707072]">03 / Access</p>
            <h3 className="mt-3 text-2xl font-medium leading-[1.2] text-[#111111]">
              Role-Based Portals
            </h3>
            <p className="mt-2 text-base leading-normal text-[#39393b]">
              Dedicated dashboards for Students, Faculty, Librarians, and Administrators.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-12 border-t border-[#cacacb] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-6 text-xs font-medium text-[#707072] sm:px-10">
          <span>CampusLib — College Library Management Platform</span>
          <span>Admin-Provisioned Access</span>
        </div>
      </footer>
    </div>
  );
}

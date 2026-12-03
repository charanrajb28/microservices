'use client';

import Link from 'next/link';
import { Badge, Card } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#fffefb] text-[#201515]">
      {/* nav-bar */}
      <nav className="sticky top-0 z-20 border-b border-[#c5c0b1] bg-[#fffefb]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2">
            <span className="inline-block h-3 w-3 rounded-[2px] bg-[#ff4f00]" />
            <span className="text-[20px] font-bold tracking-[-0.5px] text-[#201515]">
              showbook
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="rounded-[12px] px-4 py-2 text-[16px] font-normal text-[#201515] hover:bg-[#f8f4f0]"
            >
              Sign in
            </Link>
            <Link
              href="/login?mode=register"
              className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-6 py-2.5 text-[16px] font-semibold text-[#fffefb] transition-colors hover:bg-[#e54600]"
            >
              Create Account
            </Link>
          </div>
        </div>
      </nav>

      {/* hero-band */}
      <section className="mx-auto max-w-[1280px] px-6 py-16 lg:py-20">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <div>
            <p className="text-[14px] font-medium uppercase leading-[14px] tracking-[1px] text-[#201515]">
              Valkey Seat Locks + Kafka Payment Saga
            </p>
            <h1 className="mt-4 text-[48px] font-medium leading-[48px] text-[#201515] sm:text-[56px] sm:leading-[56px]">
              Book live shows with zero double-booking
            </h1>
            <p className="mt-6 max-w-xl text-[20px] font-normal leading-[30px] tracking-[-0.2px] text-[#605d52]">
              Reserve seats in real time with atomic 5-minute TTL locks, complete checkout via
              event-driven payment sagas, and receive instant QR tickets.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-6 py-3 text-[18px] font-semibold leading-[27px] text-[#fffefb] transition-colors hover:bg-[#e54600]"
              >
                Explore Shows
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-[12px] border border-[#201515] bg-[#fffefb] px-6 py-3 text-[18px] font-semibold leading-[27px] text-[#201515] transition-colors hover:bg-[#f8f4f0]"
              >
                Admin Console
              </Link>
            </div>
          </div>

          {/* Warm cream visual card */}
          <Card variant="cream" className="p-8">
            <div className="flex items-center justify-between">
              <Badge tone="orange">Live Concurrency</Badge>
              <span className="text-[14px] text-[#605d52]">300s TTL Lock</span>
            </div>
            <h2 className="mt-5 text-[24px] font-semibold leading-[30px] tracking-[-0.6px] text-[#201515]">
              How every seat stays protected
            </h2>
            <div className="mt-6 space-y-4">
              <div className="rounded-[12px] border border-[#c5c0b1] bg-[#fffefb] p-4">
                <p className="text-[14px] font-semibold text-[#201515]">
                  1. Atomic Seat Lock (Valkey)
                </p>
                <p className="mt-1 text-[14px] text-[#605d52]">
                  Selecting seats acquires an exclusive 5-minute lock so concurrent buyers cannot
                  claim the same seat.
                </p>
              </div>
              <div className="rounded-[12px] border border-[#c5c0b1] bg-[#fffefb] p-4">
                <p className="text-[14px] font-semibold text-[#201515]">
                  2. Saga Payment &amp; Rollback (Kafka)
                </p>
                <p className="mt-1 text-[14px] text-[#605d52]">
                  Confirmed payments generate a Ticket &amp; QR payload; failed payments
                  automatically release your seat locks.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </section>

      {/* content-band-cream */}
      <section className="bg-[#f8f4f0] py-16">
        <div className="mx-auto max-w-[1280px] px-6">
          <p className="text-[14px] font-medium uppercase leading-[14px] tracking-[1px] text-[#201515]">
            Platform Architecture
          </p>
          <h2 className="mt-3 text-[32px] font-medium leading-[36px] tracking-[1px] text-[#201515]">
            Five isolated services working together
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <Card variant="outline">
              <h3 className="text-[24px] font-semibold leading-[30px] tracking-[-0.6px] text-[#201515]">
                Event &amp; Seat-Locking
              </h3>
              <p className="mt-2 text-[16px] leading-[24px] text-[#605d52]">
                Manages shows, venues, and live seat maps backed by Valkey NX TTL locks and
                PostgreSQL.
              </p>
            </Card>
            <Card variant="outline">
              <h3 className="text-[24px] font-semibold leading-[30px] tracking-[-0.6px] text-[#201515]">
                Booking &amp; QR Tickets
              </h3>
              <p className="mt-2 text-[16px] leading-[24px] text-[#605d52]">
                Coordinates checkout sagas via transactional outbox and issues unique ticket codes
                with QR payloads.
              </p>
            </Card>
            <Card variant="dark">
              <h3 className="text-[24px] font-semibold leading-[30px] tracking-[-0.6px] text-[#fffefb]">
                Payment Saga + DLQ
              </h3>
              <p className="mt-2 text-[16px] leading-[24px] text-[#c5c0b1]">
                Idempotent payment processing with Kafka dead-letter queues and automatic seat
                compensation on failure.
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* footer */}
      <footer className="bg-[#201515] px-6 py-12 text-[#f8f4f0]">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-4 text-[16px] sm:flex-row">
          <span>showbook — Event Ticketing &amp; Seat-Locking Platform</span>
          <span className="text-[#c5c0b1]">Valkey Locks • Kafka Saga • PostgreSQL</span>
        </div>
      </footer>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { Badge, Card } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-[#171717]">
      {/* nav-bar-light */}
      <nav className="sticky top-0 z-20 border-b border-[#ededed] bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3ecf8e]" />
            <span className="text-[16px] font-medium tracking-[-0.32px] text-[#171717]">
              campuslib
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-[14px] font-medium text-[#171717] hover:underline"
            >
              Sign in
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-[6px] bg-[#3ecf8e] px-4 py-2 text-[14px] font-medium leading-none text-[#171717] transition-colors hover:bg-[#24b47e]"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero on pure white canvas */}
      <section className="mx-auto max-w-[1280px] px-6 py-16 sm:py-24">
        <div className="mx-auto max-w-3xl text-center">
          <Badge tone="green">Distributed Microservices</Badge>
          <h1 className="mt-5 text-[36px] font-medium leading-[1.1] tracking-[-1.2px] text-[#171717] sm:text-[64px] sm:tracking-[-1.92px]">
            Manage your library
            <br />
            scale with microservices
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-[18px] font-normal leading-[1.55] text-[#707070]">
            Search physical holdings, issue and return copies, manage reservation queues, and track
            fines — backed by isolated PostgreSQL databases and Kafka event streams.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-[6px] bg-[#3ecf8e] px-5 py-2.5 text-[14px] font-medium leading-none text-[#171717] transition-colors hover:bg-[#24b47e]"
            >
              Sign In to Portal
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-[6px] border border-[#c7c7c7] bg-white px-5 py-2.5 text-[14px] font-medium leading-none text-[#171717] transition-colors hover:bg-[#fafafa]"
            >
              Admin Access
            </Link>
          </div>
        </div>

        {/* Composited Dark Product UI Mockup */}
        <div className="mx-auto mt-14 max-w-4xl rounded-[12px] bg-[#1c1c1c] p-6 text-white shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
          <div className="flex items-center justify-between border-b border-[#2e2e2e] pb-3">
            <span className="font-mono text-[12px] text-[#9a9a9a]">
              api-gateway • microservices-cluster
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] px-2.5 py-0.5 font-mono text-[12px] text-[#3ecf8e]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#3ecf8e]" />
              6 services online
            </span>
          </div>
          <pre className="mt-4 overflow-x-auto font-mono text-[14px] leading-[1.5] text-[#ededed]">
{`POST /api/borrowing/issue  -> borrowing-service (4003) -> borrowings_db
  ├─ verify member         -> user-service      (4001) -> users_db
  ├─ lock physical copy    -> book-service      (4002) -> books_db
  └─ emit OutboxEvent      -> kafka: book.issued       -> fine-service (4005)`}
          </pre>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="border-t border-[#ededed] bg-[#fafafa] py-16 sm:py-24">
        <div className="mx-auto max-w-[1280px] px-6">
          <h2 className="text-[28px] font-medium leading-[1.2] tracking-[-0.42px] text-[#171717] sm:text-[36px] sm:tracking-[-0.72px]">
            Built for academic circulation
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <Card className="p-8">
              <h3 className="text-[22px] font-medium leading-[1.2] text-[#171717]">
                Catalog &amp; Physical Copies
              </h3>
              <p className="mt-3 text-[16px] font-normal leading-[1.5] text-[#707070]">
                Title metadata separated from barcoded physical copies with unique accession
                numbers.
              </p>
            </Card>
            <Card className="p-8">
              <h3 className="text-[22px] font-medium leading-[1.2] text-[#171717]">
                Event-Driven Queues
              </h3>
              <p className="mt-3 text-[16px] font-normal leading-[1.5] text-[#707070]">
                Kafka-powered reservation promotions, fine calculations, and transactional outbox
                delivery.
              </p>
            </Card>
            <div className="rounded-[12px] bg-[#1c1c1c] p-8 text-white shadow-[0_8px_24px_rgba(0,0,0,0.08)]">
              <h3 className="text-[22px] font-medium leading-[1.2] text-white">
                Role-Based Portals
              </h3>
              <p className="mt-3 text-[16px] font-normal leading-[1.5] text-[#9a9a9a]">
                Dedicated dashboards for Students, Faculty, Librarians, and Administrators.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#ededed] bg-white px-6 py-16 text-[#707070]">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-4 text-[13px] leading-[1.45] sm:flex-row">
          <span>campuslib — College Library Management Platform</span>
          <span>Admin-provisioned access • JWT + Internal Service Auth</span>
        </div>
      </footer>
    </div>
  );
}

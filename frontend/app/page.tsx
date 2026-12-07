"use client";

import React from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Badge, Button } from "@/components/ui";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Theater & Screen Scheduling",
    desc: "Pick any date from the 1-week calendar, choose your venue and screen, and view live seat availability.",
  },
  {
    step: "02",
    title: "Valkey Distributed Seat Locks",
    desc: "Selected seats are locked atomically in Valkey with a 120-second TTL to prevent concurrent double-booking.",
  },
  {
    step: "03",
    title: "YbeVault Checkout & E-Pass",
    desc: "Pay via the Razorpay-style checkout modal, verified by YbeVault API & webhooks, with instant QR ticket delivery.",
  },
];

const MICROSERVICES = [
  {
    name: "API Gateway",
    port: "4000",
    db: "Valkey Rate Limit",
    dot: "bg-[#f84464]",
    desc: "JWT verification, request routing, CORS, and Valkey-backed rate limiting.",
  },
  {
    name: "Auth Service",
    port: "4001",
    db: "users_db",
    dot: "bg-[#3b82f6]",
    desc: "Registration, login, bcrypt hashing, refresh tokens, and RBAC roles.",
  },
  {
    name: "Event Service",
    port: "4002",
    db: "events_db",
    dot: "bg-[#10b981]",
    desc: "Theaters, screens, coordinate grids, weekly slots, and TTL seat locks.",
  },
  {
    name: "Booking Service",
    port: "4003",
    db: "bookings_db",
    dot: "bg-[#f59e0b]",
    desc: "Booking lifecycle, transactional outbox, Ticket/QR codes, and cancellations.",
  },
  {
    name: "Payment Service",
    port: "4004",
    db: "payments_db",
    dot: "bg-[#6366f1]",
    desc: "YbeVault merchant config, payment intents, HMAC webhooks, and audit logs.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#fafafa] text-[#111827]">
      <Navbar />

      {/* Hero — Airy Negative Space + Layered SVG Illustration */}
      <section className="border-b border-[#eaeaea] bg-[radial-gradient(ellipse_at_top_right,_#fff1f2_0%,_#ffffff_58%)]">
        <div className="mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-14 px-6 py-20 sm:px-8 lg:grid-cols-12 lg:py-28">
          <div className="animate-fade-up lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-3 py-1 text-[11px] font-medium tracking-wide text-[#4b5563] shadow-2xs">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#10b981]" />
              SHOWBOOK · DISTRIBUTED TICKETING PLATFORM
            </div>

            <h1 className="mt-6 text-[38px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#111827] sm:text-[52px]">
              Event ticketing built for real-time concurrency.
            </h1>

            <p className="mt-5 max-w-[490px] text-[15.5px] leading-[1.7] text-[#6b7280]">
              Five isolated Node.js microservices powered by PostgreSQL, Valkey
              distributed seat locks, Aiven Kafka Sagas, and YbeVault payment
              settlement.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/dashboard/user">
                <Button variant="primary">Open Booking Portal →</Button>
              </Link>
              <Link href="/dashboard/admin">
                <Button variant="outline">Admin Studio</Button>
              </Link>
              <Link href="/login?mode=register">
                <Button variant="ghost">Create Account</Button>
              </Link>
            </div>

            {/* Compact Trust / Architecture Metrics */}
            <div className="mt-12 grid grid-cols-3 gap-6 border-t border-[#f0f0f0] pt-7">
              <div>
                <p className="text-[18px] font-semibold tracking-tight text-[#111827]">
                  5 Services
                </p>
                <p className="mt-0.5 text-[12px] text-[#6b7280]">
                  Isolated DBs
                </p>
              </div>
              <div>
                <p className="text-[18px] font-semibold tracking-tight text-[#111827]">
                  120s TTL
                </p>
                <p className="mt-0.5 text-[12px] text-[#6b7280]">
                  Valkey Seat Locks
                </p>
              </div>
              <div>
                <p className="text-[18px] font-semibold tracking-tight text-[#111827]">
                  Kafka + DLQ
                </p>
                <p className="mt-0.5 text-[12px] text-[#6b7280]">
                  Atomic Rollbacks
                </p>
              </div>
            </div>
          </div>

          {/* Right: Layered Seat-Locking & E-Pass SVG */}
          <div
            style={{ animationDelay: "120ms" }}
            className="animate-fade-up flex justify-center lg:col-span-6 lg:justify-end"
          >
            <div className="animate-float w-full max-w-[500px] lg:ml-auto lg:translate-x-6 xl:translate-x-10">
              <svg
                viewBox="0 0 520 390"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full"
                aria-label="ShowBook Interactive Seat-Locking and E-Pass Architecture"
              >
                <defs>
                  <filter
                    id="softCardShadow"
                    x="0"
                    y="0"
                    width="520"
                    height="390"
                    filterUnits="userSpaceOnUse"
                    colorInterpolationFilters="sRGB"
                  >
                    <feDropShadow
                      dx="0"
                      dy="14"
                      stdDeviation="16"
                      floodColor="#111827"
                      floodOpacity="0.06"
                    />
                  </filter>
                  <linearGradient
                    id="heroScreenArc"
                    x1="88"
                    y1="242"
                    x2="412"
                    y2="242"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#fecdd3" />
                    <stop offset="50%" stopColor="#f84464" />
                    <stop offset="100%" stopColor="#fecdd3" />
                  </linearGradient>
                  <linearGradient
                    id="screenCone"
                    x1="250"
                    y1="226"
                    x2="250"
                    y2="140"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop offset="0%" stopColor="#f84464" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#f84464" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Subtle Background Grid Card */}
                <g filter="url(#softCardShadow)">
                  <rect
                    x="24"
                    y="20"
                    width="452"
                    height="310"
                    rx="20"
                    fill="#ffffff"
                    stroke="#e5e7eb"
                    strokeWidth="1.2"
                  />
                </g>

                {/* Top Bar */}
                <text
                  x="48"
                  y="52"
                  fill="#111827"
                  fontSize="13"
                  fontWeight="600"
                >
                  Interstellar IMAX · Screen 1
                </text>
                <text x="48" y="68" fill="#6b7280" fontSize="10.5">
                  PVR Forum, Bengaluru · 06:30 PM IST
                </text>
                <rect
                  x="356"
                  y="40"
                  width="98"
                  height="22"
                  rx="11"
                  fill="#fff1f2"
                />
                <circle cx="370" cy="51" r="3" fill="#f84464" />
                <text
                  x="410"
                  y="54.5"
                  textAnchor="middle"
                  fill="#e11d48"
                  fontSize="9.5"
                  fontWeight="600"
                >
                  TTL · 01:58
                </text>
                <line
                  x1="24"
                  y1="84"
                  x2="476"
                  y2="84"
                  stroke="#f3f4f6"
                  strokeWidth="1"
                />

                {/* Screen Projection Glow */}
                <path
                  d="M 88 238 Q 250 208 412 238 L 380 140 L 120 140 Z"
                  fill="url(#screenCone)"
                />

                {/* Row C (Recliner) */}
                <text x="48" y="118" fill="#9ca3af" fontSize="10" fontWeight="600">
                  C
                </text>
                <rect x="78" y="102" width="36" height="24" rx="6" fill="#fffbeb" stroke="#fbbf24" />
                <rect x="122" y="102" width="36" height="24" rx="6" fill="#fffbeb" stroke="#fbbf24" />
                <rect x="166" y="102" width="36" height="24" rx="6" fill="#f3f4f6" />
                <rect x="234" y="102" width="36" height="24" rx="6" fill="#f3f4f6" />
                <rect x="278" y="102" width="36" height="24" rx="6" fill="#fffbeb" stroke="#fbbf24" />
                <rect x="322" y="102" width="36" height="24" rx="6" fill="#fffbeb" stroke="#fbbf24" />
                <rect x="366" y="102" width="36" height="24" rx="6" fill="#fff1f2" stroke="#fda4af" />

                {/* Row B (Selected B2, B3) */}
                <text x="48" y="154" fill="#9ca3af" fontSize="10" fontWeight="600">
                  B
                </text>
                <rect x="78" y="138" width="36" height="24" rx="6" fill="#ffffff" stroke="#10b981" />
                <rect x="122" y="138" width="36" height="24" rx="6" fill="#10b981" />
                <text x="140" y="153.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="600">
                  B2
                </text>
                <rect x="166" y="138" width="36" height="24" rx="6" fill="#10b981" />
                <text x="184" y="153.5" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="600">
                  B3
                </text>
                <rect x="234" y="138" width="36" height="24" rx="6" fill="#ffffff" stroke="#10b981" />
                <rect x="278" y="138" width="36" height="24" rx="6" fill="#ffffff" stroke="#10b981" />
                <rect x="322" y="138" width="36" height="24" rx="6" fill="#f3f4f6" />
                <rect x="366" y="138" width="36" height="24" rx="6" fill="#ffffff" stroke="#10b981" />

                {/* Row A (Silver) */}
                <text x="48" y="190" fill="#9ca3af" fontSize="10" fontWeight="600">
                  A
                </text>
                <rect x="78" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="122" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="166" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="234" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="278" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="322" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />
                <rect x="366" y="174" width="36" height="24" rx="6" fill="#ffffff" stroke="#d1d5db" />

                {/* Curved Cinema Screen */}
                <path
                  d="M 88 238 Q 250 212 412 238"
                  stroke="url(#heroScreenArc)"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
                <text
                  x="250"
                  y="256"
                  textAnchor="middle"
                  fill="#9ca3af"
                  fontSize="8.5"
                  fontWeight="600"
                  letterSpacing="2"
                >
                  THEATER SCREEN
                </text>

                {/* Floating Overlapping E-Pass Confirmation Card */}
                <g filter="url(#softCardShadow)">
                  <rect
                    x="56"
                    y="286"
                    width="436"
                    height="68"
                    rx="14"
                    fill="#ffffff"
                    stroke="#e5e7eb"
                    strokeWidth="1.2"
                  />
                </g>
                <rect x="74" y="303" width="34" height="34" rx="9" fill="#ecfdf5" />
                <path
                  d="M85 320L89.5 324.5L97.5 316.5"
                  stroke="#10b981"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <text x="120" y="316" fill="#111827" fontSize="12.5" fontWeight="600">
                  Seats B2, B3 Confirmed · TKT-8A4F
                </text>
                <text x="120" y="333" fill="#6b7280" fontSize="10.5">
                  Valkey Lock → YbeVault Verified → Kafka E-Pass
                </text>
                <rect x="396" y="307" width="78" height="26" rx="8" fill="#111827" />
                <text
                  x="435"
                  y="323.5"
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="10"
                  fontWeight="600"
                >
                  INR 800
                </text>
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content with Generous Vertical Rhythm */}
      <main className="mx-auto w-full max-w-[1120px] flex-1 space-y-24 px-6 py-20 sm:px-8 lg:py-28">
        {/* Section 1: Workflow */}
        <section>
          <div className="mb-10 max-w-[480px]">
            <p className="text-[11px] font-semibold tracking-widest text-[#f84464] uppercase">
              Workflow
            </p>
            <h2 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#111827]">
              How ShowBook works
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6b7280]">
              From showtime discovery to atomic seat locking and verified
              settlement.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item, idx) => (
              <div
                key={item.step}
                style={{ animationDelay: `${idx * 80}ms` }}
                className="animate-fade-up group rounded-2xl border border-[#e5e7eb] bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#d1d5db] hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#fff1f2] text-[11px] font-semibold text-[#e11d48] transition-colors group-hover:bg-[#f84464] group-hover:text-white">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-[15px] font-semibold text-[#111827]">
                  {item.title}
                </h3>
                <p className="mt-2 text-[13px] leading-[1.65] text-[#6b7280]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Microservices */}
        <section>
          <div className="mb-10 max-w-[480px]">
            <p className="text-[11px] font-semibold tracking-widest text-[#f84464] uppercase">
              Architecture
            </p>
            <h2 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-[#111827]">
              Five-service backend
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#6b7280]">
              Database-per-service isolation with event-driven Saga coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {MICROSERVICES.map((svc, idx) => (
              <div
                key={svc.name}
                style={{ animationDelay: `${idx * 60}ms` }}
                className="animate-fade-up rounded-2xl border border-[#e5e7eb] bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-[#d1d5db] hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className={`h-2 w-2 rounded-full ${svc.dot}`} />
                    <h3 className="text-[14px] font-semibold text-[#111827]">
                      {svc.name}
                    </h3>
                  </div>
                  <span className="rounded-md bg-[#f3f4f6] px-2 py-0.5 text-[11px] font-medium text-[#4b5563]">
                    :{svc.port}
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-[#9ca3af]">
                  {svc.db}
                </p>
                <p className="mt-3 text-[12.5px] leading-[1.6] text-[#6b7280]">
                  {svc.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Portals */}
        <section>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#e5e7eb] bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#d1d5db] hover:shadow-md">
              <Badge tone="green">CUSTOMER PORTAL</Badge>
              <h3 className="mt-4 text-[17px] font-semibold text-[#111827]">
                Book Shows &amp; Manage E-Passes
              </h3>
              <ul className="mt-3.5 space-y-2 text-[13px] text-[#6b7280]">
                <li className="flex items-center gap-2">
                  <span className="text-[#10b981]">✓</span> 1-week BookMyShow
                  calendar &amp; showtime pills
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#10b981]">✓</span> Coordinate seat map
                  with class pricing &amp; aisles
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#10b981]">✓</span> Valkey 120s TTL seat
                  locking &amp; YbeVault checkout
                </li>
              </ul>
              <div className="mt-6">
                <Link href="/dashboard/user">
                  <Button size="sm" variant="primary">
                    Open Customer Portal →
                  </Button>
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-[#e5e7eb] bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-[#d1d5db] hover:shadow-md">
              <Badge tone="blue">ADMIN STUDIO</Badge>
              <h3 className="mt-4 text-[17px] font-semibold text-[#111827]">
                Theaters, Screens &amp; Settlement
              </h3>
              <ul className="mt-3.5 space-y-2 text-[13px] text-[#6b7280]">
                <li className="flex items-center gap-2">
                  <span className="text-[#3b82f6]">✓</span> Register theaters &amp;
                  design custom screen layouts
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#3b82f6]">✓</span> Publish catalog
                  shows &amp; schedule 1-week slots
                </li>
                <li className="flex items-center gap-2">
                  <span className="text-[#3b82f6]">✓</span> Connect YbeVault
                  merchant account &amp; webhooks
                </li>
              </ul>
              <div className="mt-6">
                <Link href="/dashboard/admin">
                  <Button size="sm" variant="secondary">
                    Open Admin Studio →
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

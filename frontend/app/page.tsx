'use client';

import Link from 'next/link';
import { BookOpen, ArrowRight, ShieldCheck, Layers, Bell } from 'lucide-react';
import { Card } from '@/components/ui';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white">
      <nav className="border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold text-slate-900">CampusLib</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Register
            </Link>
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-block rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
            Distributed Microservices • Aiven PostgreSQL, Kafka & Valkey
          </span>
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
            College Library Management Platform
          </h1>
          <p className="mt-4 text-lg text-slate-600">
            Search physical holdings, issue and return copies, manage reservation queues, track
            fines, and monitor library circulation in real time.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Open Dashboard <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Student / Faculty Sign Up
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          <Card className="p-6">
            <Layers className="h-6 w-6 text-blue-600" />
            <h3 className="mt-3 font-semibold text-slate-900">Catalog & Physical Copies</h3>
            <p className="mt-1 text-sm text-slate-600">
              Title metadata separated from barcoded physical copies with unique accession numbers.
            </p>
          </Card>
          <Card className="p-6">
            <Bell className="h-6 w-6 text-blue-600" />
            <h3 className="mt-3 font-semibold text-slate-900">Event-Driven Queues</h3>
            <p className="mt-1 text-sm text-slate-600">
              Kafka-powered reservation promotions, fine calculations, and instant notifications.
            </p>
          </Card>
          <Card className="p-6">
            <ShieldCheck className="h-6 w-6 text-blue-600" />
            <h3 className="mt-3 font-semibold text-slate-900">Role-Based Portals</h3>
            <p className="mt-1 text-sm text-slate-600">
              Dedicated dashboards for Students, Faculty, Librarians, and Administrators.
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}

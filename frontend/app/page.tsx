'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { API_URL, getStoredAuth } from '@/lib/api';
import { Badge, Button, Card } from '@/components/ui';

interface ShowItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  venue: string;
  city: string;
  showTime: string;
  price: number;
  currency: string;
  status: string;
  totalSeats: number;
  availableSeats: number;
}

const CATEGORIES = ['ALL', 'MOVIES', 'CONCERT', 'COMEDY', 'THEATER', 'TECH'];
const CITIES = ['All Cities', 'Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad'];

export default function HomePage() {
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [city, setCity] = useState('All Cities');
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  const loadShows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/events`, { cache: 'no-store' });
      const json = (await res.json()) as { success?: boolean; data?: ShowItem[] };
      if (json.success && Array.isArray(json.data)) {
        setShows(json.data);
      }
    } catch {
      // Backend may be sleeping on free tier; keep empty state graceful
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const { accessToken } = getStoredAuth();
    setIsLoggedIn(Boolean(accessToken));
    void loadShows();
  }, [loadShows]);

  const filteredShows = useMemo(() => {
    return shows.filter((s) => {
      const matchesCategory = category === 'ALL' || s.category.toUpperCase() === category;
      const matchesCity =
        city === 'All Cities' || s.city.toLowerCase() === city.toLowerCase();
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.venue.toLowerCase().includes(q) ||
        s.city.toLowerCase().includes(q);
      return matchesCategory && matchesCity && matchesQuery;
    });
  }, [shows, category, city, query]);

  const featuredShow = filteredShows[0] || shows[0] || null;

  return (
    <div className="min-h-screen bg-[#fffefb] text-[#201515]">
      {/* Top Booking Nav */}
      <header className="sticky top-0 z-20 border-b border-[#c5c0b1] bg-[#fffefb]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex flex-1 items-center gap-4">
            <Link href="/" className="text-[22px] font-bold tracking-[-0.5px] text-[#201515]">
              ShowBook
            </Link>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for Movies, Events, Plays, Venues..."
              className="hidden w-full max-w-md rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2 text-[15px] text-[#201515] placeholder:text-[#939084] md:block"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-3 py-2 text-[14px] font-medium text-[#201515]"
            >
              {CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {isLoggedIn ? (
              <Link
                href="/dashboard/user"
                className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-5 py-2.5 text-[15px] font-semibold text-[#fffefb] transition-colors hover:bg-[#e54600]"
              >
                My Bookings
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="rounded-[12px] px-4 py-2 text-[15px] font-medium text-[#201515] hover:bg-[#f8f4f0]"
                >
                  Sign In
                </Link>
                <Link
                  href="/login?mode=register"
                  className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-5 py-2.5 text-[15px] font-semibold text-[#fffefb] transition-colors hover:bg-[#e54600]"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Category Strip */}
      <div className="border-b border-[#c5c0b1] bg-[#f8f4f0]">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors ${
                    active
                      ? 'bg-[#201515] text-[#fffefb]'
                      : 'bg-[#fffefb] text-[#201515] border border-[#c5c0b1] hover:border-[#201515]'
                  }`}
                >
                  {cat === 'ALL' ? 'All Shows' : cat}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-4 text-[14px] font-medium text-[#605d52]">
            <Link href="/dashboard/user" className="hover:text-[#201515]">
              Seat Map
            </Link>
            <Link href="/dashboard/admin" className="hover:text-[#201515]">
              Admin Console
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile Search */}
      <div className="mx-auto max-w-[1280px] px-6 pt-4 md:hidden">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search movies, events, venues..."
          className="w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[15px] text-[#201515] placeholder:text-[#939084]"
        />
      </div>

      {/* Featured Spotlight Banner */}
      <section className="mx-auto max-w-[1280px] px-6 pt-8">
        <div className="rounded-[12px] bg-[#201515] p-8 text-[#fffefb] sm:p-12">
          <div className="grid items-center gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <p className="text-[14px] font-medium uppercase tracking-[1px] text-[#ff4f00]">
                {featuredShow ? `${featuredShow.category} • Spotlight` : 'Live Ticketing'}
              </p>
              <h1 className="mt-3 text-[36px] font-medium leading-[40px] sm:text-[52px] sm:leading-[54px]">
                {featuredShow ? featuredShow.title : 'Movies, concerts & live shows'}
              </h1>
              <p className="mt-4 max-w-2xl text-[18px] leading-[27px] text-[#c5c0b1]">
                {featuredShow
                  ? `${featuredShow.venue}, ${featuredShow.city} • ${new Date(
                      featuredShow.showTime
                    ).toLocaleString()}`
                  : 'Pick your seats with real-time 5-minute Valkey seat locks and instant ticket confirmation.'}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-4">
                <Link
                  href={
                    featuredShow
                      ? `/dashboard/user?showId=${featuredShow.id}`
                      : '/dashboard/user'
                  }
                  className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-6 py-3 text-[16px] font-semibold text-[#fffefb] transition-colors hover:bg-[#e54600]"
                >
                  {featuredShow
                    ? `Book Tickets • ${featuredShow.currency} ${featuredShow.price.toFixed(0)}`
                    : 'Browse All Shows'}
                </Link>
                {featuredShow && (
                  <span className="text-[14px] font-medium text-[#c5c0b1]">
                    {featuredShow.availableSeats} of {featuredShow.totalSeats} seats available
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-[12px] border border-[#36342e] bg-[#2f2a26] p-6">
              <p className="text-[12px] font-medium uppercase tracking-[1px] text-[#c5c0b1]">
                Booking Flow
              </p>
              <ul className="mt-4 space-y-3 text-[15px] text-[#f8f4f0]">
                <li>1. Pick a movie or live show</li>
                <li>2. Select &amp; lock seats (5-min Valkey TTL)</li>
                <li>3. Pay &amp; get instant Ticket + QR code</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* BookMyShow-style Movies & Shows Listing Grid */}
      <section className="mx-auto max-w-[1280px] px-6 py-12">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-[14px] font-medium uppercase tracking-[1px] text-[#605d52]">
              {city}
            </p>
            <h2 className="mt-1 text-[32px] font-medium leading-[36px] text-[#201515]">
              Recommended Movies &amp; Shows
            </h2>
          </div>
          <Button variant="tertiary" size="sm" onClick={loadShows}>
            Refresh
          </Button>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 rounded-[12px] bg-[#f8f4f0] p-6" />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {filteredShows.map((show) => (
              <Card
                key={show.id}
                variant="outline"
                className="flex flex-col justify-between overflow-hidden p-0"
              >
                <div>
                  {/* Poster / Show Banner */}
                  <div className="flex aspect-[4/3] flex-col justify-between bg-[#f8f4f0] p-5 border-b border-[#201515]">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={show.status === 'ON_SALE' ? 'orange' : 'dark'}>
                        {show.category}
                      </Badge>
                      <span className="text-[12px] font-semibold text-[#605d52]">
                        {show.availableSeats}/{show.totalSeats} left
                      </span>
                    </div>
                    <div>
                      <h3 className="text-[20px] font-bold leading-[25px] tracking-[-0.5px] text-[#201515]">
                        {show.title}
                      </h3>
                    </div>
                  </div>

                  {/* Show Details */}
                  <div className="p-5">
                    <p className="text-[14px] font-medium text-[#201515]">{show.venue}</p>
                    <p className="mt-1 text-[13px] text-[#605d52]">
                      {show.city} • {new Date(show.showTime).toLocaleDateString()}{' '}
                      {new Date(show.showTime).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-[#c5c0b1] px-5 py-4">
                  <span className="text-[18px] font-bold text-[#201515]">
                    {show.currency} {show.price.toFixed(0)}
                  </span>
                  <Link
                    href={`/dashboard/user?showId=${show.id}`}
                    className="inline-flex items-center justify-center rounded-[12px] bg-[#ff4f00] px-4 py-2 text-[14px] font-semibold text-[#fffefb] transition-colors hover:bg-[#e54600]"
                  >
                    Book Seats
                  </Link>
                </div>
              </Card>
            ))}

            {filteredShows.length === 0 && (
              <Card variant="cream" className="col-span-full text-center">
                <p className="text-[18px] font-medium text-[#201515]">
                  No shows match your filter.
                </p>
                <p className="mt-1 text-[15px] text-[#605d52]">
                  Try clearing the search or create a new movie/show from the Admin Console.
                </p>
              </Card>
            )}
          </div>
        )}
      </section>

      {/* Footer */}
      <footer className="bg-[#201515] px-6 py-12 text-[#f8f4f0]">
        <div className="mx-auto flex max-w-[1280px] flex-col justify-between gap-4 text-[15px] sm:flex-row">
          <span>ShowBook — Movies &amp; Live Show Ticketing</span>
          <span className="text-[#c5c0b1]">Valkey Seat Locks • Kafka Payment Saga</span>
        </div>
      </footer>
    </div>
  );
}

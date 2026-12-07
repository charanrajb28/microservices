"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Badge, Button, getCategoryBannerStyle } from "@/components/ui";

interface ShowItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  venue: string;
  city: string;
  screenName?: string | null;
  showTime: string;
  price: number;
  currency: string;
  status: string;
  totalSeats: number;
  availableSeats: number;
}

const CATEGORIES = ["ALL", "MOVIES", "CONCERT", "COMEDY", "THEATER", "TECH"];
const CITIES = ["All Cities", "Bengaluru", "Mumbai", "Delhi", "Hyderabad"];

export default function HomePage() {
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedCity, setSelectedCity] = useState("All Cities");
  const [nowMs, setNowMs] = useState(0);

  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const cat = params.get("category");
      const city = params.get("city");
      if (cat && CATEGORIES.includes(cat.toUpperCase())) {
        setSelectedCategory(cat.toUpperCase());
      }
      if (city && CITIES.includes(city)) {
        setSelectedCity(city);
      }
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadShows() {
      setLoading(true);
      setError("");
      try {
        const res = await fetch(`${API_URL}/api/events`);
        const json = (await res.json()) as {
          success?: boolean;
          data?: ShowItem[];
          error?: { message?: string };
        };
        if (!res.ok || !json.success) {
          throw new Error(json.error?.message || "Failed to load shows");
        }
        if (!cancelled) {
          setShows(json.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to connect to ShowBook API"
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadShows();
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredShows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return shows.filter((show) => {
      if (nowMs && new Date(show.showTime).getTime() <= nowMs) return false;
      const matchesCategory =
        selectedCategory === "ALL" ||
        show.category.toUpperCase() === selectedCategory;
      const matchesCity =
        selectedCity === "All Cities" ||
        show.city.toLowerCase() === selectedCity.toLowerCase();
      const matchesQuery =
        !q ||
        show.title.toLowerCase().includes(q) ||
        show.venue.toLowerCase().includes(q) ||
        show.city.toLowerCase().includes(q) ||
        show.category.toLowerCase().includes(q);
      return matchesCategory && matchesCity && matchesQuery;
    });
  }, [shows, query, selectedCategory, selectedCity]);

  const featuredShow = filteredShows[0] || shows[0] || null;

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f7] text-[#111827]">
      <Navbar />

      {/* Search & City Filter Bar */}
      <section className="border-b border-[#e5e7eb] bg-white">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-3 px-4 py-4 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search for Movies, Events, Plays, Venues, or Cities..."
              className="h-11 w-full rounded-lg border border-[#d1d5db] bg-[#f9fafb] px-4 text-[14px] text-[#111827] placeholder-[#6b7280] focus:border-[#f84464] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-11 rounded-lg border border-[#d1d5db] bg-white px-3.5 text-[14px] font-medium text-[#111827] focus:border-[#f84464] focus:outline-none"
            >
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-8 sm:px-6">
        {/* Promotional Hero Banner */}
        <section className="rounded-2xl border border-[#fecdd3] bg-gradient-to-r from-[#fff1f2] via-white to-[#ffe4e6] p-6 sm:p-10">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-[620px]">
              <Badge tone="rose">NOW BOOKING</Badge>
              <h1 className="mt-3 text-[30px] font-bold tracking-tight text-[#111827] sm:text-[40px]">
                Movies, Concerts &amp; Live Shows in Your City
              </h1>
              <p className="mt-2.5 text-[16px] leading-relaxed text-[#4b5563]">
                Pick your seats on an interactive theater map, hold them with
                real-time seat locks, and get your instant digital ticket pass.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a href="#recommended">
                  <Button variant="primary">Explore Shows</Button>
                </a>
                <Link href="/dashboard/user?tab=tickets">
                  <Button variant="outline">My Tickets &amp; E-Pass</Button>
                </Link>
              </div>
            </div>

            {featuredShow && (
              <div className="w-full max-w-[340px] rounded-xl border border-[#e5e7eb] bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="amber">FEATURED</Badge>
                  <span className="text-[12px] font-medium text-[#6b7280]">
                    {featuredShow.city}
                  </span>
                </div>
                <h2 className="mt-2.5 text-[18px] font-semibold text-[#111827]">
                  {featuredShow.title}
                </h2>
                <p className="mt-1 text-[13px] text-[#4b5563]">
                  {featuredShow.venue}
                </p>
                <p className="mt-1 text-[12px] text-[#6b7280]">
                  {new Date(featuredShow.showTime).toLocaleString()}
                </p>
                <div className="mt-4 flex items-center justify-between border-t border-[#e5e7eb] pt-3">
                  <span className="text-[15px] font-semibold text-[#111827]">
                    {featuredShow.currency} {featuredShow.price}
                  </span>
                  <Link href={`/dashboard/user?showId=${featuredShow.id}`}>
                    <Button size="sm" variant="primary">
                      Book Tickets
                    </Button>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Category Pill Filter */}
        <div className="mt-8 flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#f84464] text-white"
                    : "border border-[#e5e7eb] bg-white text-[#4b5563] hover:bg-[#f9fafb] hover:text-[#111827]"
                }`}
              >
                {cat === "ALL" ? "All Categories" : cat}
              </button>
            );
          })}
        </div>

        {/* Recommended Movies & Live Events Grid */}
        <section id="recommended" className="mt-8">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[22px] font-bold tracking-tight text-[#111827]">
              Recommended Movies &amp; Live Events
            </h2>
            <span className="text-[13px] font-medium text-[#6b7280]">
              {filteredShows.length} show{filteredShows.length === 1 ? "" : "s"}
            </span>
          </div>

          {error && (
            <div className="mb-6 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-5 text-[14px] text-[#dc2626]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-72 animate-pulse rounded-xl border border-[#e5e7eb] bg-white"
                />
              ))}
            </div>
          ) : filteredShows.length === 0 ? (
            <div className="rounded-xl border border-[#e5e7eb] bg-white p-12 text-center">
              <p className="text-[16px] font-semibold text-[#111827]">
                No shows found
              </p>
              <p className="mt-1 text-[14px] text-[#6b7280]">
                Try changing your city, category, or search term.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {filteredShows.map((show) => (
                <div
                  key={show.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#e5e7eb] bg-white shadow-xs transition-shadow hover:shadow-md"
                >
                  {/* Poster Header */}
                  <div
                    className={`flex h-36 flex-col justify-between bg-gradient-to-br p-4 ${getCategoryBannerStyle(
                      show.category
                    )}`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-white/90 px-2.5 py-0.5 text-[11px] font-semibold text-[#111827]">
                        {show.category}
                      </span>
                      <Badge
                        tone={
                          show.status === "ON_SALE"
                            ? "green"
                            : show.status === "CANCELLED"
                            ? "red"
                            : "neutral"
                        }
                      >
                        {show.status}
                      </Badge>
                    </div>
                    <p className="text-[12px] font-semibold uppercase tracking-wider opacity-80">
                      {show.city}
                    </p>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <h3 className="line-clamp-2 text-[16px] font-semibold text-[#111827]">
                        {show.title}
                      </h3>
                      <p className="mt-1 text-[13px] text-[#4b5563]">
                        {show.venue}
                        {show.screenName ? ` · ${show.screenName}` : ""}
                      </p>
                      <p className="mt-1 text-[12px] text-[#6b7280]">
                        {new Date(show.showTime).toLocaleString()}
                      </p>
                    </div>

                    <div className="mt-4 border-t border-[#e5e7eb] pt-3">
                      <div className="mb-3 flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-[#111827]">
                          {show.currency} {show.price}
                        </span>
                        <span className="text-[#059669] font-medium">
                          {show.availableSeats} / {show.totalSeats} seats left
                        </span>
                      </div>
                      <Link
                        href={`/dashboard/user?showId=${show.id}`}
                        className="block"
                      >
                        <Button size="sm" variant="primary" className="w-full">
                          Book Tickets
                        </Button>
                      </Link>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}

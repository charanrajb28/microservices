"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { useCommandPalette } from "@/components/CommandPalette";
import { Badge, Button, CategoryIconTile } from "@/components/ui";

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

const CATEGORIES = ["ALL", "MOVIES", "CONCERT", "COMEDY", "THEATER", "TECH"];
const CITIES = ["All Cities", "Bengaluru", "Mumbai", "Delhi", "Hyderabad"];

export default function HomePage() {
  const { openPalette } = useCommandPalette();
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [selectedCity, setSelectedCity] = useState("All Cities");
  const [paletteHover, setPaletteHover] = useState(0);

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
  const previewRows = shows.slice(0, 4);

  return (
    <div className="min-h-screen flex flex-col bg-[#07080a] text-[#f4f4f6]">
      <Navbar />

      {/* Hero Band — Raycast red diagonal stripe motif + Command Palette Mockup */}
      <section className="hero-stripe-band border-b border-[#242728] px-4 py-16 sm:px-6 lg:py-24">
        <div className="relative z-10 mx-auto grid max-w-[1240px] grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="mb-4 flex items-center gap-2">
              <Badge tone="blue">VALKEY TTL LOCKS</Badge>
              <Badge tone="neutral">KAFKA SAGA</Badge>
            </div>
            <h1 className="display-wordmark text-[40px] font-semibold leading-[1.1] tracking-[-0.5px] text-[#f4f4f6] sm:text-[56px] lg:text-[64px]">
              Book movies &amp; live shows. Zero double-bookings.
            </h1>
            <p className="mt-5 max-w-[520px] text-[18px] leading-[1.6] text-[#cdcdcd]">
              Pick your city, lock your exact seats in real time, and check out
              with atomic Saga rollbacks. Built like a command palette for live
              entertainment.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#catalog">
                <Button variant="primary">Explore Shows</Button>
              </a>
              <Button variant="tertiary" onClick={openPalette}>
                Quick Jump <span className="keycap ml-1">⌘ K</span>
              </Button>
            </div>
          </div>

          {/* Right: Raycast-style Command Palette Mockup showing live events */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[16px] border border-[#242728] bg-[#0d0d0d]">
              <div className="flex items-center justify-between border-b border-[#242728] px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ff6161]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#ffc533]/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#59d499]/70" />
                  <span className="ml-2 text-[13px] text-[#9c9c9d]">
                    ShowBook Launcher
                  </span>
                </div>
                <span className="keycap">⌘ K</span>
              </div>

              <div className="p-2">
                {previewRows.length > 0 ? (
                  previewRows.map((item, idx) => (
                    <Link
                      key={item.id}
                      href={`/dashboard/user?showId=${item.id}`}
                      onMouseEnter={() => setPaletteHover(idx)}
                      className={`flex items-center justify-between gap-3 rounded-[6px] px-3 py-2.5 transition-colors ${
                        paletteHover === idx
                          ? "bg-[#121212] text-[#ffffff]"
                          : "bg-transparent text-[#cdcdcd]"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <CategoryIconTile category={item.category} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-medium text-[#f4f4f6]">
                            {item.title}
                          </p>
                          <p className="truncate text-[12px] text-[#9c9c9d]">
                            {item.venue} · {item.city} · {item.currency}{" "}
                            {item.price}
                          </p>
                        </div>
                      </div>
                      <span className="keycap shrink-0">
                        {item.availableSeats} seats
                      </span>
                    </Link>
                  ))
                ) : (
                  <div className="px-4 py-8 text-center text-[14px] text-[#9c9c9d]">
                    {loading
                      ? "Loading live shows from catalog..."
                      : "Start the backend or publish a show in Admin Studio."}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between border-t border-[#242728] bg-[#101111] px-4 py-2.5 text-[12px] text-[#9c9c9d]">
                <span>Select any event to open seat map</span>
                <span className="flex items-center gap-1.5">
                  <span className="keycap">⏎</span> Book Seats
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalog Section */}
      <main
        id="catalog"
        className="mx-auto w-full max-w-[1240px] flex-1 px-4 py-16 sm:px-6 lg:py-24"
      >
        {/* Search & City Bar */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, concerts, comedy, venues, or cities..."
              className="h-11 w-full rounded-[8px] border border-[#242728] bg-[#101111] px-4 text-[15px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <select
              value={selectedCity}
              onChange={(e) => setSelectedCity(e.target.value)}
              className="h-11 rounded-[8px] border border-[#242728] bg-[#101111] px-3.5 text-[14px] text-[#f4f4f6] focus:border-white/25 focus:outline-none"
            >
              {CITIES.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Category Pill Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#101111] text-[#ffffff] border border-[#242728]"
                    : "bg-transparent text-[#9c9c9d] border border-transparent hover:text-[#f4f4f6]"
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Featured Spotlight */}
        {featuredShow && !loading && (
          <div className="mt-10 rounded-[10px] border border-[#242728] bg-[#101111] p-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
              <div className="flex items-start gap-4">
                <CategoryIconTile category={featuredShow.category} size="lg" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="yellow">FEATURED</Badge>
                    <Badge tone="neutral">{featuredShow.category}</Badge>
                    <span className="text-[12px] text-[#9c9c9d]">
                      {featuredShow.city}
                    </span>
                  </div>
                  <h2 className="mt-2 text-[22px] font-medium text-[#f4f4f6]">
                    {featuredShow.title}
                  </h2>
                  <p className="mt-1 text-[14px] text-[#cdcdcd]">
                    {featuredShow.venue} ·{" "}
                    {new Date(featuredShow.showTime).toLocaleString()} ·{" "}
                    {featuredShow.availableSeats}/{featuredShow.totalSeats}{" "}
                    seats available
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <div className="text-left md:text-right">
                  <p className="text-[12px] text-[#9c9c9d]">Starting at</p>
                  <p className="text-[20px] font-medium text-[#ffffff]">
                    {featuredShow.currency} {featuredShow.price}
                  </p>
                </div>
                <Link href={`/dashboard/user?showId=${featuredShow.id}`}>
                  <Button variant="primary">Book Seats</Button>
                </Link>
              </div>
            </div>
          </div>
        )}

        {/* Listing Grid */}
        <div className="mt-10">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-[20px] font-medium tracking-[0.2px] text-[#f4f4f6]">
              Now Showing &amp; Upcoming
            </h2>
            <span className="text-[13px] text-[#9c9c9d]">
              {filteredShows.length} listing
              {filteredShows.length === 1 ? "" : "s"}
            </span>
          </div>

          {error && (
            <div className="rounded-[10px] border border-[#242728] bg-[#0d0d0d] p-6 text-[14px] text-[#ff6161]">
              {error}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="h-32 animate-pulse rounded-[8px] border border-[#242728] bg-[#0d0d0d]"
                />
              ))}
            </div>
          ) : filteredShows.length === 0 ? (
            <div className="rounded-[10px] border border-[#242728] bg-[#0d0d0d] p-10 text-center">
              <p className="text-[16px] text-[#f4f4f6]">
                No shows match your current filter.
              </p>
              <p className="mt-1 text-[14px] text-[#9c9c9d]">
                Try clearing the search query or switching cities.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {filteredShows.map((show) => (
                <div
                  key={show.id}
                  className="flex flex-col justify-between gap-4 rounded-[8px] border border-[#242728] bg-[#0d0d0d] p-4 transition-colors hover:border-white/20 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <CategoryIconTile category={show.category} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-[16px] font-medium text-[#f4f4f6]">
                          {show.title}
                        </h3>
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
                      <p className="mt-1 truncate text-[13px] text-[#9c9c9d]">
                        {show.venue}, {show.city}
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#6a6b6c]">
                        {new Date(show.showTime).toLocaleString()} ·{" "}
                        {show.availableSeats} / {show.totalSeats} seats left ·{" "}
                        <span className="text-[#cdcdcd]">
                          {show.currency} {show.price}
                        </span>
                      </p>
                    </div>
                  </div>

                  <Link
                    href={`/dashboard/user?showId=${show.id}`}
                    className="shrink-0"
                  >
                    <Button size="sm" variant="outline">
                      Book Seats
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}

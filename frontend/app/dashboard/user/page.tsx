"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card, StatCard } from "@/components/ui";
import {
  toLocalDateKey,
  WeekCalendarStrip,
} from "@/components/WeekCalendarStrip";
import {
  CheckoutIntent,
  RazorpayCheckoutModal,
} from "@/components/RazorpayCheckoutModal";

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

interface SeatItem {
  id: string;
  showId: string;
  gridRow?: number;
  gridCol?: number;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier?: string;
  price?: number;
  status: "AVAILABLE" | "LOCKED" | "BOOKED";
  lockedBy: string | null;
  lockedUntil: string | null;
}

interface BookingItem {
  id: string;
  showId: string;
  showTitle: string;
  seatIds: string[];
  seatLabels: string[];
  totalAmount: number;
  currency: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED";
  ticketCode: string | null;
  qrPayload: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface PaymentItem {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: string;
  transactionRef: string | null;
  failureReason: string | null;
  createdAt: string;
}

const USER_NAV: NavItem[] = [
  { id: "shows", label: "Browse Shows" },
  { id: "seatmap", label: "Seat Map & Checkout" },
  { id: "tickets", label: "My Tickets & E-Pass" },
  { id: "payments", label: "Payment History" },
];

export default function UserPortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeSection, setActiveSection] = useState("shows");
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [query, setQuery] = useState("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    setSelectedDate(toLocalDateKey(new Date()));
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);
  const [selectedShow, setSelectedShow] = useState<ShowItem | null>(null);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutIntent, setCheckoutIntent] = useState<CheckoutIntent | null>(
    null
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const [showsRes, bookingsRes, paymentsRes] = await Promise.all([
        apiRequest<ShowItem[]>("/api/events"),
        apiRequest<BookingItem[]>("/api/bookings/my"),
        apiRequest<PaymentItem[]>("/api/payments/my"),
      ]);
      setShows(showsRes.data);
      setBookings(bookingsRes.data);
      setPayments(paymentsRes.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load portal data"
      );
    }
  }, []);

  const handleSearchShows = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await apiRequest<ShowItem[]>(
        `/api/events?q=${encodeURIComponent(query.trim())}`
      );
      setShows(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setBusy(false);
    }
  };

  const loadShowSeats = useCallback(async (showId: string) => {
    try {
      const res = await apiRequest<{ show: ShowItem; seats: SeatItem[] }>(
        `/api/events/${showId}`
      );
      setSelectedShow(res.data.show);
      setSeats(res.data.seats);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load seat map"
      );
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadOverview();
    }
  }, [authLoading, user, loadOverview]);

  useEffect(() => {
    if (!authLoading && user && typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const showIdParam = params.get("showId");
      const tabParam = params.get("tab");
      if (showIdParam) {
        void loadShowSeats(showIdParam);
        setActiveSection("seatmap");
      } else if (tabParam && USER_NAV.some((item) => item.id === tabParam)) {
        setActiveSection(tabParam);
      }
    }
  }, [authLoading, user, loadShowSeats]);

  const seatsByRow = useMemo(() => {
    const map = new Map<string, SeatItem[]>();
    for (const seat of seats) {
      const list = map.get(seat.rowLabel) || [];
      list.push(seat);
      map.set(seat.rowLabel, list);
    }
    return Array.from(map.entries());
  }, [seats]);

  const toggleSeat = (seat: SeatItem) => {
    if (seat.status === "BOOKED") return;
    if (seat.status === "LOCKED" && seat.lockedBy !== user?.id) return;
    setSelectedSeatIds((prev) =>
      prev.includes(seat.id)
        ? prev.filter((id) => id !== seat.id)
        : [...prev, seat.id]
    );
  };

  const handleLockSeats = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/${selectedShow.id}/lock`, {
        method: "POST",
        body: JSON.stringify({ seatIds: selectedSeatIds }),
      });
      setMessage("Seats locked for 120 seconds. Complete payment below.");
      await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to lock seats");
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseLocks = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/${selectedShow.id}/unlock`, {
        method: "POST",
        body: JSON.stringify({ seatIds: selectedSeatIds }),
      });
      setSelectedSeatIds([]);
      setMessage("Released selected seat locks.");
      await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to unlock seats");
    } finally {
      setBusy(false);
    }
  };

  const handleOpenRazorpayCheckout = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      // Ensure seats are locked before opening payment checkout
      await apiRequest(`/api/events/${selectedShow.id}/lock`, {
        method: "POST",
        body: JSON.stringify({ seatIds: selectedSeatIds }),
      });

      const selectedSeats = seats.filter((s) => selectedSeatIds.includes(s.id));
      const totalAmount = selectedSeats.reduce(
        (sum, s) => sum + (s.price ?? selectedShow.price),
        0
      );
      const seatLabels = selectedSeats.map((s) => s.seatCode);

      const intentRes = await apiRequest<CheckoutIntent>(
        "/api/payments/checkout/intent",
        {
          method: "POST",
          body: JSON.stringify({
            amount: totalAmount,
            description: `${selectedShow.title} (${seatLabels.join(", ")})`,
          }),
        }
      );

      setCheckoutIntent(intentRes.data);
      setCheckoutOpen(true);
      await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to start YbeVault checkout"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCheckoutSuccess = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) {
      throw new Error("No seats selected for booking");
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      let res: { data: BookingItem };
      try {
        res = await apiRequest<BookingItem>("/api/bookings", {
          method: "POST",
          body: JSON.stringify({
            showId: selectedShow.id,
            seatIds: selectedSeatIds,
            simulateOutcome: "SUCCESS",
            paymentVerified: true,
          }),
        });
      } catch {
        // If 120s Valkey lock expired while user was paying, re-lock and retry once
        await apiRequest(`/api/events/${selectedShow.id}/lock`, {
          method: "POST",
          body: JSON.stringify({ seatIds: selectedSeatIds }),
        });
        res = await apiRequest<BookingItem>("/api/bookings", {
          method: "POST",
          body: JSON.stringify({
            showId: selectedShow.id,
            seatIds: selectedSeatIds,
            simulateOutcome: "SUCCESS",
            paymentVerified: true,
          }),
        });
      }
      setCheckoutOpen(false);
      setCheckoutIntent(null);
      setSelectedSeatIds([]);
      setMessage(
        `Payment verified! Booking ${res.data.status}${
          res.data.ticketCode ? ` — Ticket ${res.data.ticketCode} issued` : ""
        }`
      );
      await Promise.all([loadShowSeats(selectedShow.id), loadOverview()]);
      setActiveSection("tickets");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Checkout failed";
      setError(msg);
      throw new Error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, {
        method: "POST",
      });
      setMessage("Booking cancelled and seats released.");
      await loadOverview();
      if (selectedShow) await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel booking");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
        Loading ShowBook portal...
      </div>
    );
  }

  return (
    <DashboardShell
      title="Customer Booking Portal"
      subtitle="Browse shows, lock your seats in real time, and manage your digital tickets."
      roleBadge="USER"
      user={user}
      navItems={USER_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
      {/* Top KPI Summary */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Available Shows" value={shows.length} />
        <StatCard
          label="Confirmed Tickets"
          value={bookings.filter((b) => b.status === "CONFIRMED").length}
        />
        <StatCard label="Payment Transactions" value={payments.length} />
      </div>

      {message && (
        <div className="mb-4 rounded-xl border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-[14px] font-medium text-[#065f46]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[14px] font-medium text-[#dc2626]">
          {error}
        </div>
      )}

      {/* Section 1: Browse Shows — 1-Week BookMyShow Calendar & Showtimes */}
      {activeSection === "shows" && (
        <div className="space-y-5">
          <form
            onSubmit={handleSearchShows}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search movies, shows, cities, or theaters..."
              className="h-10 flex-1 rounded-lg border border-[#d1d5db] bg-white px-3.5 text-[14px] text-[#111827] placeholder-[#9ca3af] focus:border-[#f84464] focus:outline-none"
            />
            <Button type="submit" variant="primary" disabled={busy}>
              Search
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setQuery("");
                void loadOverview();
              }}
            >
              Reset
            </Button>
          </form>

          <WeekCalendarStrip
            selectedDate={selectedDate}
            onSelectDate={setSelectedDate}
            showCountsByDate={shows
              .filter((s) => !nowMs || new Date(s.showTime).getTime() > nowMs)
              .reduce<Record<string, number>>((acc, s) => {
                const k = toLocalDateKey(s.showTime);
                acc[k] = (acc[k] || 0) + 1;
                return acc;
              }, {})}
          />

          {(() => {
            const visibleShows = shows.filter(
              (s) =>
                toLocalDateKey(s.showTime) === selectedDate &&
                (!nowMs || new Date(s.showTime).getTime() > nowMs)
            );

            if (visibleShows.length === 0) {
              return (
                <Card>
                  <p className="text-[14px] text-[#6b7280]">
                    No shows scheduled for this date. Try selecting another date
                    above.
                  </p>
                </Card>
              );
            }

            // Group BookMyShow-style: Title -> Venue -> Showtime Pills
            const byTitle = visibleShows.reduce<Record<string, ShowItem[]>>(
              (acc, s) => {
                acc[s.title] = acc[s.title] || [];
                acc[s.title].push(s);
                return acc;
              },
              {}
            );

            return (
              <div className="space-y-4">
                {Object.entries(byTitle).map(([title, titleShows]) => {
                  const first = titleShows[0];
                  const byVenue = titleShows.reduce<Record<string, ShowItem[]>>(
                    (acc, s) => {
                      const vKey = `${s.venue}, ${s.city}`;
                      acc[vKey] = acc[vKey] || [];
                      acc[vKey].push(s);
                      return acc;
                    },
                    {}
                  );

                  return (
                    <Card key={title} className="p-5">
                      <div className="flex flex-wrap items-center gap-2 border-b border-[#e5e7eb] pb-3">
                        <h3 className="text-[18px] font-bold text-[#111827]">
                          {title}
                        </h3>
                        <Badge tone="rose">{first.category}</Badge>
                      </div>

                      <div className="mt-4 space-y-4">
                        {Object.entries(byVenue).map(([venueLabel, slots]) => (
                          <div
                            key={venueLabel}
                            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between"
                          >
                            <div className="sm:w-64 shrink-0">
                              <p className="text-[14px] font-semibold text-[#111827]">
                                {venueLabel}
                              </p>
                            </div>
                            <div className="flex flex-1 flex-wrap gap-2">
                              {slots.map((slot) => (
                                <button
                                  key={slot.id}
                                  type="button"
                                  onClick={() => {
                                    void loadShowSeats(slot.id);
                                    setSelectedSeatIds([]);
                                    setActiveSection("seatmap");
                                  }}
                                  className="rounded-lg border border-[#10b981] bg-white px-3.5 py-2 text-left transition-colors hover:bg-[#ecfdf5] cursor-pointer"
                                >
                                  <p className="text-[13px] font-bold text-[#059669]">
                                    {new Date(slot.showTime).toLocaleTimeString(
                                      [],
                                      { hour: "2-digit", minute: "2-digit" }
                                    )}
                                  </p>
                                  <p className="text-[11px] text-[#4b5563]">
                                    {slot.screenName || "Standard"} ·{" "}
                                    {slot.currency} {slot.price}+
                                  </p>
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </Card>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {/* Section 2: Seat Map & Checkout */}
      {activeSection === "seatmap" && (
        <div className="space-y-6">
          {!selectedShow ? (
            <Card>
              <p className="text-[15px] text-[#4b5563]">
                Select a movie or show first to open its seat map.
              </p>
              <Button
                className="mt-4"
                variant="primary"
                onClick={() => setActiveSection("shows")}
              >
                Browse Shows
              </Button>
            </Card>
          ) : (
            <>
              <Card>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <Badge tone="rose">{selectedShow.category}</Badge>
                    <h2 className="mt-2 text-[20px] font-bold text-[#111827]">
                      {selectedShow.title}
                    </h2>
                    <p className="text-[13px] text-[#4b5563]">
                      {selectedShow.venue}
                      {selectedShow.screenName
                        ? ` · ${selectedShow.screenName}`
                        : ""}
                      , {selectedShow.city} · {selectedShow.currency}{" "}
                      {selectedShow.price} per ticket
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => void loadShowSeats(selectedShow.id)}
                  >
                    Refresh Seat Map
                  </Button>
                </div>
              </Card>

              <Card>
                {/* Theater Screen */}
                <div className="mb-6 rounded-lg border border-[#e5e7eb] bg-[#f8fafc] py-2.5 text-center text-[12px] font-semibold tracking-widest text-[#6b7280] uppercase">
                  All eyes this way please — Screen / Stage
                </div>

                {/* Legend */}
                <div className="mb-6 flex flex-wrap items-center gap-4 text-[12px] text-[#4b5563]">
                  <span className="flex items-center gap-1.5">
                    <span className="h-4 w-4 rounded border border-[#10b981] bg-white" />
                    Available
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-4 w-4 rounded bg-[#10b981]" />
                    Selected
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-4 w-4 rounded border border-[#f59e0b] bg-[#fef3c7]" />
                    Locked
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="h-4 w-4 rounded bg-[#e5e7eb]" />
                    Sold / Booked
                  </span>
                </div>

                {/* Seat Rows */}
                <div className="overflow-x-auto pb-2">
                  <div className="w-max space-y-2">
                  {seatsByRow.map(([rowLabel, rowSeats]) => {
                    const rowTier = rowSeats[0]?.tier;
                    return (
                      <div key={rowLabel} className="flex flex-nowrap items-center gap-2">
                        <div className="flex w-24 shrink-0 items-center gap-1.5">
                          <span className="w-5 text-[12px] font-semibold text-[#6b7280]">
                            {rowLabel}
                          </span>
                          {rowTier && (
                            <span className="truncate rounded bg-[#f3f4f6] px-1.5 py-0.5 text-[10px] font-medium text-[#4b5563]">
                              {rowTier} · {selectedShow.currency}{" "}
                              {rowSeats[0]?.price ?? selectedShow.price}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-nowrap gap-1">
                          {(() => {
                            let expectedCol = 1;
                            return rowSeats.map((seat) => {
                              const col = seat.gridCol ?? seat.seatNumber;
                              const gaps: React.ReactNode[] = [];
                              while (expectedCol < col) {
                                gaps.push(
                                  <div
                                    key={`gap-${rowLabel}-${expectedCol}`}
                                    className="h-7 w-9 shrink-0"
                                  />
                                );
                                expectedCol++;
                              }
                              expectedCol = col + 1;

                              const isSelected = selectedSeatIds.includes(
                                seat.id
                              );
                              const isMine =
                                seat.status === "LOCKED" &&
                                seat.lockedBy === user.id;
                              const isOtherLock =
                                seat.status === "LOCKED" &&
                                seat.lockedBy !== user.id;
                              const isBooked = seat.status === "BOOKED";

                              let cls =
                                "border-[#10b981] bg-white text-[#065f46] hover:bg-[#ecfdf5]";
                              if (isBooked) {
                                cls =
                                  "border-[#e5e7eb] bg-[#e5e7eb] text-[#9ca3af] cursor-not-allowed";
                              } else if (isOtherLock) {
                                cls =
                                  "border-[#f59e0b] bg-[#fef3c7] text-[#b45309] cursor-not-allowed";
                              } else if (isSelected) {
                                cls =
                                  "border-[#059669] bg-[#10b981] text-white font-semibold";
                              } else if (isMine) {
                                cls =
                                  "border-[#3b82f6] bg-[#eff6ff] text-[#1d4ed8] font-medium";
                              }

                              return (
                                <React.Fragment key={seat.id}>
                                  {gaps}
                                  <button
                                    type="button"
                                    disabled={isBooked || isOtherLock}
                                    onClick={() => toggleSeat(seat)}
                                    className={`h-7 w-9 shrink-0 rounded border text-[10px] transition-colors cursor-pointer ${cls}`}
                                  >
                                    {seat.seatCode}
                                  </button>
                                </React.Fragment>
                              );
                            });
                          })()}
                        </div>
                      </div>
                    );
                  })}
                  </div>
                </div>

                {/* Checkout Bar */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e5e7eb] pt-5">
                  <div className="flex flex-wrap items-center gap-3 text-[14px] text-[#374151]">
                    <span>
                      Selected Seats:{" "}
                      <strong className="text-[#111827]">
                        {selectedSeatIds.length}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Total:{" "}
                      <strong className="text-[#111827]">
                        {selectedShow.currency}{" "}
                        {seats
                          .filter((s) => selectedSeatIds.includes(s.id))
                          .reduce(
                            (sum, s) => sum + (s.price ?? selectedShow.price),
                            0
                          )
                          .toFixed(2)}
                      </strong>
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleLockSeats()}
                    >
                      1. Lock Seats (120s)
                    </Button>
                    <Button
                      variant="ghost"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleReleaseLocks()}
                    >
                      Release
                    </Button>
                    <Button
                      variant="primary"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleOpenRazorpayCheckout()}
                    >
                      2. Pay via YbeVault Checkout
                    </Button>
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {/* Section 3: My Tickets & E-Pass */}
      {activeSection === "tickets" && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <Card>
              <p className="text-[14px] text-[#6b7280]">
                You have no bookings yet. Browse shows to book your first ticket!
              </p>
            </Card>
          ) : (
            bookings.map((b) => (
              <Card key={b.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-semibold text-[#111827]">
                        {b.showTitle}
                      </h3>
                      <Badge
                        tone={
                          b.status === "CONFIRMED"
                            ? "green"
                            : b.status === "CANCELLED"
                            ? "red"
                            : "amber"
                        }
                      >
                        {b.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[13px] text-[#4b5563]">
                      Seats: <strong>{b.seatLabels.join(", ")}</strong> ·{" "}
                      {b.currency} {b.totalAmount}
                    </p>
                    {b.ticketCode && (
                      <p className="mt-1 text-[12px] font-medium text-[#2563eb]">
                        E-Pass Ticket Code: {b.ticketCode}
                      </p>
                    )}
                    {b.failureReason && (
                      <p className="mt-1 text-[12px] text-[#dc2626]">
                        Reason: {b.failureReason}
                      </p>
                    )}
                  </div>

                  {b.status !== "CANCELLED" && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => void handleCancelBooking(b.id)}
                    >
                      Cancel Booking
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Section 4: Payment History */}
      {activeSection === "payments" && (
        <div className="space-y-3">
          {payments.length === 0 ? (
            <Card>
              <p className="text-[14px] text-[#6b7280]">
                No payment transactions recorded yet.
              </p>
            </Card>
          ) : (
            payments.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[15px] font-semibold text-[#111827]">
                      {p.currency} {p.amount}
                    </p>
                    <p className="text-[12px] text-[#6b7280]">
                      Ref: {p.transactionRef || p.bookingId} ·{" "}
                      {new Date(p.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <Badge
                    tone={
                      p.status === "SUCCEEDED"
                        ? "green"
                        : p.status === "FAILED"
                        ? "red"
                        : "amber"
                    }
                  >
                    {p.status}
                  </Badge>
                </div>
              </Card>
            ))
          )}
        </div>
      )}
      <RazorpayCheckoutModal
        open={checkoutOpen}
        intent={checkoutIntent}
        showTitle={selectedShow?.title || "ShowBook Ticket"}
        seatLabels={seats
          .filter((s) => selectedSeatIds.includes(s.id))
          .map((s) => s.seatCode)}
        onClose={() => setCheckoutOpen(false)}
        onSuccess={handleCheckoutSuccess}
      />
    </DashboardShell>
  );
}

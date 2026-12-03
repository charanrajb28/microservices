"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import {
  Badge,
  Button,
  Card,
  CategoryIconTile,
  StatCard,
} from "@/components/ui";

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

interface SeatItem {
  id: string;
  showId: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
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
  { id: "shows", label: "Browse Shows", shortcut: "1" },
  { id: "seatmap", label: "Seat Map & Checkout", shortcut: "2" },
  { id: "tickets", label: "My Tickets & QR", shortcut: "3" },
  { id: "payments", label: "Payment History", shortcut: "4" },
];

export default function UserPortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeSection, setActiveSection] = useState("shows");
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [query, setQuery] = useState("");
  const [selectedShow, setSelectedShow] = useState<ShowItem | null>(null);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [simulateOutcome, setSimulateOutcome] = useState<"SUCCESS" | "FAIL">(
    "SUCCESS"
  );
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const [showsRes, bookingsRes, paymentsRes] = await Promise.all([
        apiRequest<ShowItem[]>(`/api/events?q=${encodeURIComponent(query)}`),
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
  }, [query]);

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
      } else if (
        tabParam &&
        USER_NAV.some((item) => item.id === tabParam)
      ) {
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
      setMessage("Seats locked via Valkey TTL (120s). Complete checkout below.");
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

  const handleCheckout = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiRequest<BookingItem>("/api/bookings", {
        method: "POST",
        body: JSON.stringify({
          showId: selectedShow.id,
          seatIds: selectedSeatIds,
          simulateOutcome,
        }),
      });
      setSelectedSeatIds([]);
      setMessage(
        `Booking ${res.data.status}: ${
          res.data.ticketCode
            ? `Ticket ${res.data.ticketCode} issued`
            : "Processing via Kafka Saga"
        }`
      );
      await Promise.all([loadShowSeats(selectedShow.id), loadOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed");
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
      <div className="flex min-h-screen items-center justify-center bg-[#07080a] text-[#9c9c9d]">
        Loading ShowBook portal...
      </div>
    );
  }

  return (
    <DashboardShell
      title="User Booking Portal"
      subtitle="Lock seats in real time with Valkey TTL and manage your QR passes."
      roleBadge="USER"
      user={user}
      navItems={USER_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
      {/* Top Stats */}
      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Live Shows" value={shows.length} />
        <StatCard
          label="Confirmed Tickets"
          value={bookings.filter((b) => b.status === "CONFIRMED").length}
        />
        <StatCard label="Payment Records" value={payments.length} />
      </div>

      {message && (
        <div className="mb-4 rounded-[8px] border border-[#59d499]/30 bg-[rgba(89,212,153,0.12)] px-4 py-3 text-[14px] text-[#59d499]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-[8px] border border-[#ff6161]/30 bg-[rgba(255,97,97,0.12)] px-4 py-3 text-[14px] text-[#ff6161]">
          {error}
        </div>
      )}

      {/* Section 1: Browse Shows */}
      {activeSection === "shows" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter shows by title, city, or venue..."
              className="h-10 flex-1 rounded-[8px] border border-[#242728] bg-[#101111] px-3.5 text-[14px] text-[#ffffff] placeholder-[#6a6b6c] focus:border-white/25 focus:outline-none"
            />
            <Button variant="tertiary" onClick={() => void loadOverview()}>
              Refresh
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {shows.map((show) => (
              <Card key={show.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CategoryIconTile category={show.category} size="md" />
                    <div>
                      <h3 className="text-[16px] font-medium text-[#f4f4f6]">
                        {show.title}
                      </h3>
                      <p className="mt-0.5 text-[13px] text-[#9c9c9d]">
                        {show.venue} · {show.city}
                      </p>
                      <p className="mt-1 text-[12px] text-[#6a6b6c]">
                        {new Date(show.showTime).toLocaleString()} ·{" "}
                        {show.availableSeats}/{show.totalSeats} seats ·{" "}
                        {show.currency} {show.price}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => {
                      void loadShowSeats(show.id);
                      setSelectedSeatIds([]);
                      setActiveSection("seatmap");
                    }}
                  >
                    Select Seats
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Section 2: Seat Map & Checkout */}
      {activeSection === "seatmap" && (
        <div className="space-y-6">
          {!selectedShow ? (
            <Card>
              <p className="text-[15px] text-[#cdcdcd]">
                Select a show first to view its live seat map.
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
              <Card elevated>
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <Badge tone="neutral">{selectedShow.category}</Badge>
                    <h2 className="mt-2 text-[20px] font-medium text-[#f4f4f6]">
                      {selectedShow.title}
                    </h2>
                    <p className="text-[13px] text-[#9c9c9d]">
                      {selectedShow.venue}, {selectedShow.city} ·{" "}
                      {selectedShow.currency} {selectedShow.price} per seat
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="tertiary"
                    onClick={() => void loadShowSeats(selectedShow.id)}
                  >
                    Sync Seat Map
                  </Button>
                </div>
              </Card>

              <Card>
                <div className="mb-6 rounded-[6px] border border-[#242728] bg-[#101111] py-2 text-center text-[12px] tracking-[2px] text-[#9c9c9d] uppercase">
                  Stage / Screen This Way
                </div>

                <div className="space-y-3 overflow-x-auto pb-2">
                  {seatsByRow.map(([rowLabel, rowSeats]) => (
                    <div key={rowLabel} className="flex items-center gap-2">
                      <span className="w-6 text-[12px] font-medium text-[#9c9c9d]">
                        {rowLabel}
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {rowSeats.map((seat) => {
                          const isSelected = selectedSeatIds.includes(seat.id);
                          const isMine =
                            seat.status === "LOCKED" &&
                            seat.lockedBy === user.id;
                          const isOtherLock =
                            seat.status === "LOCKED" &&
                            seat.lockedBy !== user.id;
                          const isBooked = seat.status === "BOOKED";

                          let cls =
                            "border-[#242728] bg-[#101111] text-[#f4f4f6] hover:border-white/30";
                          if (isBooked) {
                            cls =
                              "border-[#242728] bg-[#18191a] text-[#434345] cursor-not-allowed";
                          } else if (isOtherLock) {
                            cls =
                              "border-[#ffc533]/40 bg-[rgba(255,197,51,0.12)] text-[#ffc533] cursor-not-allowed";
                          } else if (isSelected) {
                            cls =
                              "border-[#ffffff] bg-[#ffffff] text-[#000000] font-medium";
                          } else if (isMine) {
                            cls =
                              "border-[#59d499]/50 bg-[rgba(89,212,153,0.15)] text-[#59d499]";
                          }

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              disabled={isBooked || isOtherLock}
                              onClick={() => toggleSeat(seat)}
                              className={`h-9 w-11 rounded-[6px] border text-[12px] transition-colors cursor-pointer ${cls}`}
                            >
                              {seat.seatCode}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#242728] pt-5">
                  <div className="flex flex-wrap items-center gap-3 text-[13px] text-[#cdcdcd]">
                    <span>
                      Selected:{" "}
                      <strong className="text-[#ffffff]">
                        {selectedSeatIds.length}
                      </strong>
                    </span>
                    <span>·</span>
                    <span>
                      Total:{" "}
                      <strong className="text-[#ffffff]">
                        {selectedShow.currency}{" "}
                        {(selectedSeatIds.length * selectedShow.price).toFixed(
                          2
                        )}
                      </strong>
                    </span>
                    <select
                      value={simulateOutcome}
                      onChange={(e) =>
                        setSimulateOutcome(
                          e.target.value as "SUCCESS" | "FAIL"
                        )
                      }
                      className="h-8 rounded-[6px] border border-[#242728] bg-[#101111] px-2.5 text-[12px] text-[#f4f4f6]"
                    >
                      <option value="SUCCESS">Simulate Payment: SUCCESS</option>
                      <option value="FAIL">
                        Simulate Payment: FAIL (Saga Rollback)
                      </option>
                    </select>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="tertiary"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleLockSeats()}
                    >
                      1. Lock Seats
                    </Button>
                    <Button
                      variant="secondary"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleReleaseLocks()}
                    >
                      Release
                    </Button>
                    <Button
                      variant="primary"
                      disabled={busy || selectedSeatIds.length === 0}
                      onClick={() => void handleCheckout()}
                    >
                      2. Confirm &amp; Pay
                    </Button>
                  </div>
                </div>
              </Card>
            </>
          )}
        </div>
      )}

      {/* Section 3: My Tickets & QR */}
      {activeSection === "tickets" && (
        <div className="space-y-4">
          {bookings.length === 0 ? (
            <Card>
              <p className="text-[14px] text-[#9c9c9d]">
                You have no bookings yet.
              </p>
            </Card>
          ) : (
            bookings.map((b) => (
              <Card key={b.id} className="p-5">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-medium text-[#f4f4f6]">
                        {b.showTitle}
                      </h3>
                      <Badge
                        tone={
                          b.status === "CONFIRMED"
                            ? "green"
                            : b.status === "CANCELLED"
                            ? "red"
                            : "yellow"
                        }
                      >
                        {b.status}
                      </Badge>
                    </div>
                    <p className="mt-1 text-[13px] text-[#9c9c9d]">
                      Seats: {b.seatLabels.join(", ")} · {b.currency}{" "}
                      {b.totalAmount}
                    </p>
                    {b.ticketCode && (
                      <p className="mt-1 text-[12px] text-[#57c1ff]">
                        Ticket Code: {b.ticketCode}
                      </p>
                    )}
                    {b.failureReason && (
                      <p className="mt-1 text-[12px] text-[#ff6161]">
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
              <p className="text-[14px] text-[#9c9c9d]">
                No payment transactions yet.
              </p>
            </Card>
          ) : (
            payments.map((p) => (
              <Card key={p.id} className="p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-[14px] font-medium text-[#f4f4f6]">
                      {p.currency} {p.amount}
                    </p>
                    <p className="text-[12px] text-[#9c9c9d]">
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
                        : "yellow"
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
    </DashboardShell>
  );
}

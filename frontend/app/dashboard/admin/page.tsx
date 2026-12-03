"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card, StatCard } from "@/components/ui";

interface ShowItem {
  id: string;
  title: string;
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

interface BookingItem {
  id: string;
  showTitle: string;
  userEmail: string;
  seatLabels: string[];
  totalAmount: number;
  currency: string;
  status: string;
  createdAt: string;
}

interface PaymentStats {
  totalPayments: number;
  succeededCount: number;
  failedCount: number;
  totalRevenue: number;
}

const ADMIN_NAV: NavItem[] = [
  { id: "overview", label: "Overview", shortcut: "1" },
  { id: "create", label: "Publish Show / Movie", shortcut: "2" },
  { id: "shows", label: "Manage Inventory", shortcut: "3" },
  { id: "bookings", label: "Bookings Audit", shortcut: "4" },
];

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout } = useAuth("ADMIN");
  const [activeSection, setActiveSection] = useState("overview");
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [paymentStats, setPaymentStats] = useState<PaymentStats | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [showForm, setShowForm] = useState({
    title: "",
    description: "",
    category: "MOVIES",
    venue: "",
    city: "Bengaluru",
    showTime: "",
    price: 350,
    rows: 5,
    seatsPerRow: 8,
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [showsRes, bookingsRes, statsRes] = await Promise.all([
        apiRequest<ShowItem[]>("/api/events"),
        apiRequest<BookingItem[]>("/api/bookings"),
        apiRequest<PaymentStats>("/api/payments/stats"),
      ]);
      setShows(showsRes.data);
      setBookings(bookingsRes.data);
      setPaymentStats(statsRes.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin data"
      );
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadAdminData();
    }
  }, [authLoading, user, loadAdminData]);

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/events", {
        method: "POST",
        body: JSON.stringify({
          ...showForm,
          price: Number(showForm.price),
          rows: Number(showForm.rows),
          seatsPerRow: Number(showForm.seatsPerRow),
          showTime: new Date(showForm.showTime).toISOString(),
        }),
      });
      setMessage(`Published "${showForm.title}" with seat layout.`);
      setShowForm({
        ...showForm,
        title: "",
        description: "",
        venue: "",
      });
      await loadAdminData();
      setActiveSection("shows");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create show");
    } finally {
      setBusy(false);
    }
  };

  const handleStatusChange = async (showId: string, status: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/${showId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      setMessage(`Updated show status to ${status}.`);
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update status");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07080a] text-[#9c9c9d]">
        Loading Admin Studio...
      </div>
    );
  }

  return (
    <DashboardShell
      title="Admin Studio"
      subtitle="Publish movies & live shows, manage seat inventory, and monitor Saga revenue."
      roleBadge="ADMIN"
      user={user}
      navItems={ADMIN_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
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

      {activeSection === "overview" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Published Shows" value={shows.length} />
          <StatCard label="Total Bookings" value={bookings.length} />
          <StatCard
            label="Succeeded Payments"
            value={paymentStats?.succeededCount ?? 0}
          />
          <StatCard
            label="Total Revenue"
            value={`INR ${paymentStats?.totalRevenue ?? 0}`}
          />
        </div>
      )}

      {activeSection === "create" && (
        <Card>
          <h2 className="text-[18px] font-medium text-[#f4f4f6]">
            Publish Movie or Live Show
          </h2>
          <form
            onSubmit={handleCreateShow}
            className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <input
              required
              type="text"
              placeholder="Title (e.g. Interstellar IMAX)"
              value={showForm.title}
              onChange={(e) =>
                setShowForm({ ...showForm, title: e.target.value })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c]"
            />

            <select
              value={showForm.category}
              onChange={(e) =>
                setShowForm({ ...showForm, category: e.target.value })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff]"
            >
              <option value="MOVIES">Movie</option>
              <option value="CONCERT">Concert</option>
              <option value="COMEDY">Comedy</option>
              <option value="THEATER">Theater</option>
              <option value="TECH">Tech Summit</option>
            </select>

            <input
              required
              type="text"
              placeholder="Venue (e.g. PVR IMAX Forum)"
              value={showForm.venue}
              onChange={(e) =>
                setShowForm({ ...showForm, venue: e.target.value })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c]"
            />

            <input
              required
              type="text"
              placeholder="City"
              value={showForm.city}
              onChange={(e) =>
                setShowForm({ ...showForm, city: e.target.value })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff] placeholder-[#6a6b6c]"
            />

            <input
              required
              type="datetime-local"
              value={showForm.showTime}
              onChange={(e) =>
                setShowForm({ ...showForm, showTime: e.target.value })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff]"
            />

            <input
              required
              type="number"
              min={1}
              placeholder="Ticket Price (INR)"
              value={showForm.price}
              onChange={(e) =>
                setShowForm({ ...showForm, price: Number(e.target.value) })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff]"
            />

            <input
              required
              type="number"
              min={1}
              max={12}
              placeholder="Rows"
              value={showForm.rows}
              onChange={(e) =>
                setShowForm({ ...showForm, rows: Number(e.target.value) })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff]"
            />

            <input
              required
              type="number"
              min={2}
              max={20}
              placeholder="Seats per Row"
              value={showForm.seatsPerRow}
              onChange={(e) =>
                setShowForm({
                  ...showForm,
                  seatsPerRow: Number(e.target.value),
                })
              }
              className="h-9 rounded-[8px] border border-[#242728] bg-[#101111] px-3 text-[14px] text-[#ffffff]"
            />

            <div className="md:col-span-2">
              <Button type="submit" disabled={busy}>
                {busy ? "Publishing..." : "Publish Show & Generate Seats"}
              </Button>
            </div>
          </form>
        </Card>
      )}

      {activeSection === "shows" && (
        <div className="space-y-3">
          {shows.map((s) => (
            <Card key={s.id} className="p-4">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[16px] font-medium text-[#f4f4f6]">
                      {s.title}
                    </h3>
                    <Badge tone="neutral">{s.category}</Badge>
                    <Badge
                      tone={s.status === "ON_SALE" ? "green" : "yellow"}
                    >
                      {s.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] text-[#9c9c9d]">
                    {s.venue}, {s.city} · {s.availableSeats}/{s.totalSeats}{" "}
                    seats available · {s.currency} {s.price}
                  </p>
                </div>

                <select
                  value={s.status}
                  disabled={busy}
                  onChange={(e) => void handleStatusChange(s.id, e.target.value)}
                  className="h-8 rounded-[6px] border border-[#242728] bg-[#101111] px-2.5 text-[12px] text-[#f4f4f6]"
                >
                  <option value="UPCOMING">UPCOMING</option>
                  <option value="ON_SALE">ON_SALE</option>
                  <option value="CANCELLED">CANCELLED</option>
                  <option value="COMPLETED">COMPLETED</option>
                </select>
              </div>
            </Card>
          ))}
        </div>
      )}

      {activeSection === "bookings" && (
        <div className="space-y-3">
          {bookings.map((b) => (
            <Card key={b.id} className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-[14px] font-medium text-[#f4f4f6]">
                    {b.showTitle} · {b.userEmail}
                  </p>
                  <p className="text-[12px] text-[#9c9c9d]">
                    Seats: {b.seatLabels.join(", ")} · {b.currency}{" "}
                    {b.totalAmount}
                  </p>
                </div>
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
            </Card>
          ))}
        </div>
      )}
    </DashboardShell>
  );
}

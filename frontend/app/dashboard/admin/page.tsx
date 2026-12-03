"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card, StatCard } from "@/components/ui";

interface ScreenItem {
  id: string;
  theaterId: string;
  name: string;
  screenType: string;
  rows: number;
  seatsPerRow: number;
  totalSeats: number;
}

interface TheaterItem {
  id: string;
  name: string;
  city: string;
  address: string | null;
  screens: ScreenItem[];
}

interface ShowItem {
  id: string;
  title: string;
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
  { id: "overview", label: "Overview" },
  { id: "theaters", label: "Theaters & Screens" },
  { id: "create", label: "Publish Show / Movie" },
  { id: "shows", label: "Manage Inventory" },
  { id: "bookings", label: "Bookings Audit" },
];

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout } = useAuth("ADMIN");
  const [activeSection, setActiveSection] = useState("overview");
  const [theaters, setTheaters] = useState<TheaterItem[]>([]);
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [paymentStats, setPaymentStats] = useState<PaymentStats | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [theaterForm, setTheaterForm] = useState({
    name: "",
    city: "Bengaluru",
    address: "",
  });

  const [screenForm, setScreenForm] = useState({
    theaterId: "",
    name: "",
    screenType: "IMAX",
    rows: 5,
    seatsPerRow: 8,
  });

  const [showForm, setShowForm] = useState({
    title: "",
    description: "",
    category: "MOVIES",
    screenId: "",
    venue: "",
    city: "Bengaluru",
    showTime: "",
    price: 350,
    rows: 5,
    seatsPerRow: 8,
  });

  const loadAdminData = useCallback(async () => {
    try {
      const [theatersRes, showsRes, bookingsRes, statsRes] = await Promise.all([
        apiRequest<TheaterItem[]>("/api/events/theaters"),
        apiRequest<ShowItem[]>("/api/events"),
        apiRequest<BookingItem[]>("/api/bookings"),
        apiRequest<PaymentStats>("/api/payments/stats"),
      ]);
      setTheaters(theatersRes.data);
      setShows(showsRes.data);
      setBookings(bookingsRes.data);
      setPaymentStats(statsRes.data);
      if (theatersRes.data.length > 0) {
        setScreenForm((prev) =>
          prev.theaterId ? prev : { ...prev, theaterId: theatersRes.data[0].id }
        );
      }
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

  const handleCreateTheater = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/events/theaters", {
        method: "POST",
        body: JSON.stringify(theaterForm),
      });
      setMessage(`Registered theater "${theaterForm.name}".`);
      setTheaterForm({ name: "", city: "Bengaluru", address: "" });
      await loadAdminData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to register theater"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenForm.theaterId) {
      setError("Please select a theater first.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest(`/api/events/theaters/${screenForm.theaterId}/screens`, {
        method: "POST",
        body: JSON.stringify({
          name: screenForm.name,
          screenType: screenForm.screenType,
          rows: Number(screenForm.rows),
          seatsPerRow: Number(screenForm.seatsPerRow),
        }),
      });
      setMessage(`Added "${screenForm.name}" with seat template.`);
      setScreenForm((prev) => ({ ...prev, name: "" }));
      await loadAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add screen");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await apiRequest("/api/events", {
        method: "POST",
        body: JSON.stringify({
          title: showForm.title,
          description: showForm.description || undefined,
          category: showForm.category,
          screenId: showForm.screenId || undefined,
          venue: showForm.screenId ? undefined : showForm.venue,
          city: showForm.screenId ? undefined : showForm.city,
          price: Number(showForm.price),
          rows: showForm.screenId ? undefined : Number(showForm.rows),
          seatsPerRow: showForm.screenId
            ? undefined
            : Number(showForm.seatsPerRow),
          showTime: new Date(showForm.showTime).toISOString(),
        }),
      });
      setMessage(`Published "${showForm.title}".`);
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
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
        Loading Admin Portal...
      </div>
    );
  }

  return (
    <DashboardShell
      title="Admin Portal"
      subtitle="Register theaters & screens, publish movies/shows, and audit bookings."
      roleBadge="ADMIN"
      user={user}
      navItems={ADMIN_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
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

      {activeSection === "overview" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered Theaters" value={theaters.length} />
          <StatCard label="Published Shows" value={shows.length} />
          <StatCard label="Total Bookings" value={bookings.length} />
          <StatCard
            label="Total Revenue"
            value={`INR ${paymentStats?.totalRevenue ?? 0}`}
          />
        </div>
      )}

      {activeSection === "theaters" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Register Theater */}
            <Card>
              <h2 className="text-[18px] font-bold text-[#111827]">
                1. Register Theater / Venue
              </h2>
              <form onSubmit={handleCreateTheater} className="mt-4 space-y-3">
                <input
                  required
                  type="text"
                  placeholder="Theater Name (e.g. PVR Forum IMAX)"
                  value={theaterForm.name}
                  onChange={(e) =>
                    setTheaterForm({ ...theaterForm, name: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
                <input
                  required
                  type="text"
                  placeholder="City"
                  value={theaterForm.city}
                  onChange={(e) =>
                    setTheaterForm({ ...theaterForm, city: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
                <input
                  type="text"
                  placeholder="Address (Optional)"
                  value={theaterForm.address}
                  onChange={(e) =>
                    setTheaterForm({ ...theaterForm, address: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
                <Button type="submit" disabled={busy}>
                  Register Theater
                </Button>
              </form>
            </Card>

            {/* Add Screen + Seat Layout */}
            <Card>
              <h2 className="text-[18px] font-bold text-[#111827]">
                2. Add Screen &amp; Seat Layout
              </h2>
              <form onSubmit={handleCreateScreen} className="mt-4 space-y-3">
                <select
                  required
                  value={screenForm.theaterId}
                  onChange={(e) =>
                    setScreenForm({ ...screenForm, theaterId: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                >
                  <option value="">Select Theater...</option>
                  {theaters.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.city})
                    </option>
                  ))}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="text"
                    placeholder="Screen Name (e.g. Screen 1)"
                    value={screenForm.name}
                    onChange={(e) =>
                      setScreenForm({ ...screenForm, name: e.target.value })
                    }
                    className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                  />
                  <select
                    value={screenForm.screenType}
                    onChange={(e) =>
                      setScreenForm({
                        ...screenForm,
                        screenType: e.target.value,
                      })
                    }
                    className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                  >
                    <option value="IMAX">IMAX</option>
                    <option value="DOLBY_ATMOS">Dolby Atmos</option>
                    <option value="STANDARD">Standard 2D</option>
                    <option value="4DX">4DX</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    required
                    type="number"
                    min={1}
                    max={12}
                    placeholder="Rows"
                    value={screenForm.rows}
                    onChange={(e) =>
                      setScreenForm({
                        ...screenForm,
                        rows: Number(e.target.value),
                      })
                    }
                    className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                  />
                  <input
                    required
                    type="number"
                    min={2}
                    max={20}
                    placeholder="Seats per Row"
                    value={screenForm.seatsPerRow}
                    onChange={(e) =>
                      setScreenForm({
                        ...screenForm,
                        seatsPerRow: Number(e.target.value),
                      })
                    }
                    className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                  />
                </div>
                <Button type="submit" disabled={busy}>
                  Add Screen &amp; Generate Seat Template
                </Button>
              </form>
            </Card>
          </div>

          {/* Registered Theaters List */}
          <div className="space-y-3">
            {theaters.map((t) => (
              <Card key={t.id} className="p-5">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-[16px] font-bold text-[#111827]">
                      {t.name}
                    </h3>
                    <p className="text-[13px] text-[#6b7280]">
                      {t.city}
                      {t.address ? ` · ${t.address}` : ""}
                    </p>
                  </div>
                  <Badge tone="blue">{t.screens.length} Screens</Badge>
                </div>
                {t.screens.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.screens.map((sc) => (
                      <span
                        key={sc.id}
                        className="rounded-lg border border-[#e5e7eb] bg-[#f8fafc] px-3 py-1.5 text-[12px] font-medium text-[#374151]"
                      >
                        {sc.name} ({sc.screenType}) · {sc.totalSeats} seats (
                        {sc.rows}×{sc.seatsPerRow})
                      </span>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {activeSection === "create" && (
        <Card>
          <h2 className="text-[18px] font-bold text-[#111827]">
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
              className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af]"
            />

            <select
              value={showForm.category}
              onChange={(e) =>
                setShowForm({ ...showForm, category: e.target.value })
              }
              className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
            >
              <option value="MOVIES">Movie</option>
              <option value="CONCERT">Concert</option>
              <option value="COMEDY">Comedy</option>
              <option value="THEATER">Theater</option>
              <option value="TECH">Tech Summit</option>
            </select>

            <select
              value={showForm.screenId}
              onChange={(e) =>
                setShowForm({ ...showForm, screenId: e.target.value })
              }
              className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] md:col-span-2"
            >
              <option value="">
                Custom Venue (manual rows &amp; seats below)
              </option>
              {theaters.flatMap((t) =>
                t.screens.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {t.name} ({t.city}) — {sc.name} ({sc.totalSeats} seats)
                  </option>
                ))
              )}
            </select>

            {!showForm.screenId && (
              <>
                <input
                  required
                  type="text"
                  placeholder="Custom Venue Name"
                  value={showForm.venue}
                  onChange={(e) =>
                    setShowForm({ ...showForm, venue: e.target.value })
                  }
                  className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af]"
                />
                <input
                  required
                  type="text"
                  placeholder="City"
                  value={showForm.city}
                  onChange={(e) =>
                    setShowForm({ ...showForm, city: e.target.value })
                  }
                  className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827] placeholder-[#9ca3af]"
                />
              </>
            )}

            <input
              required
              type="datetime-local"
              value={showForm.showTime}
              onChange={(e) =>
                setShowForm({ ...showForm, showTime: e.target.value })
              }
              className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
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
              className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
            />

            {!showForm.screenId && (
              <>
                <input
                  required
                  type="number"
                  min={1}
                  max={12}
                  placeholder="Rows (1-12)"
                  value={showForm.rows}
                  onChange={(e) =>
                    setShowForm({ ...showForm, rows: Number(e.target.value) })
                  }
                  className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />

                <input
                  required
                  type="number"
                  min={2}
                  max={20}
                  placeholder="Seats per Row (2-20)"
                  value={showForm.seatsPerRow}
                  onChange={(e) =>
                    setShowForm({
                      ...showForm,
                      seatsPerRow: Number(e.target.value),
                    })
                  }
                  className="h-10 rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                />
              </>
            )}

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
                    <h3 className="text-[16px] font-semibold text-[#111827]">
                      {s.title}
                    </h3>
                    <Badge tone="rose">{s.category}</Badge>
                    <Badge tone={s.status === "ON_SALE" ? "green" : "amber"}>
                      {s.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[13px] text-[#4b5563]">
                    {s.venue}
                    {s.screenName ? ` · ${s.screenName}` : ""}, {s.city} ·{" "}
                    {s.availableSeats}/{s.totalSeats} seats available ·{" "}
                    {s.currency} {s.price}
                  </p>
                </div>

                <select
                  value={s.status}
                  disabled={busy}
                  onChange={(e) => void handleStatusChange(s.id, e.target.value)}
                  className="h-9 rounded-lg border border-[#d1d5db] bg-white px-3 text-[13px] font-medium text-[#111827]"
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
                  <p className="text-[14px] font-semibold text-[#111827]">
                    {b.showTitle} · {b.userEmail}
                  </p>
                  <p className="text-[12px] text-[#6b7280]">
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
                      : "amber"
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

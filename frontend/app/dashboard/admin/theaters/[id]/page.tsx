"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card } from "@/components/ui";
import {
  toLocalDateKey,
  WeekCalendarStrip,
} from "@/components/WeekCalendarStrip";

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

interface CatalogShowItem {
  id: string;
  title: string;
  showType: string;
  category: string;
  language: string;
  durationMinutes: number;
  status: string;
}

interface ShowItem {
  id: string;
  title: string;
  category: string;
  showType?: string;
  language?: string;
  durationMinutes?: number;
  venue: string;
  city: string;
  theaterId?: string | null;
  screenId?: string | null;
  screenName?: string | null;
  showTime: string;
  price: number;
  currency: string;
  status: string;
  totalSeats: number;
  availableSeats: number;
}

interface SavedScreenSeat {
  gridRow: number;
  gridCol: number;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  tier: string;
}

interface SeatCell {
  gridRow: number;
  gridCol: number;
  rowLabel: string;
  selected: boolean;
  className: string;
}

const DEFAULT_CLASSES = ["Silver", "Gold", "Recliner"];

const CLASS_STYLES = [
  "border-[#cbd5e1] bg-[#f8fafc] text-[#1e293b]",
  "border-[#f59e0b] bg-[#fffbeb] text-[#92400e]",
  "border-[#f84464] bg-[#fff1f2] text-[#9f1239]",
  "border-[#3b82f6] bg-[#eff6ff] text-[#1e40af]",
  "border-[#10b981] bg-[#ecfdf5] text-[#065f46]",
];

function TheaterDashboardContent() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const theaterId = params?.id;
  const { user, loading: authLoading, logout } = useAuth("ADMIN");

  const [activeSection, setActiveSection] = useState("overview");
  const [theater, setTheater] = useState<TheaterItem | null>(null);
  const [theaterShows, setTheaterShows] = useState<ShowItem[]>([]);
  const [availableCatalog, setAvailableCatalog] = useState<CatalogShowItem[]>([]);
  const [loadingTheater, setLoadingTheater] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    setSelectedDate(toLocalDateKey(new Date()));
    setNowMs(Date.now());
    const t = setInterval(() => setNowMs(Date.now()), 60000);
    return () => clearInterval(t);
  }, []);

  // Weekly Slot Scheduler state
  const [slotCatalogId, setSlotCatalogId] = useState("");
  const [slotScreenId, setSlotScreenId] = useState("");
  const [slotStartDate, setSlotStartDate] = useState("");

  useEffect(() => {
    setSlotStartDate(new Date().toISOString().slice(0, 10));
  }, []);
  const [slotDays, setSlotDays] = useState(7);
  const [slotTimes, setSlotTimes] = useState<string[]>(["10:00", "14:00", "18:30"]);
  const [newTimeInput, setNewTimeInput] = useState("21:30");
  const [classPrices, setClassPrices] = useState<Record<string, number>>({});
  const [screenClasses, setScreenClasses] = useState<string[]>([]);

  // Builder state (Create or Edit)
  const [editingScreenId, setEditingScreenId] = useState<string | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [screenName, setScreenName] = useState("");
  const [screenType, setScreenType] = useState("IMAX");
  const [rows, setRows] = useState(5);
  const [seatsPerRow, setSeatsPerRow] = useState(10);

  const [classes, setClasses] = useState<string[]>(DEFAULT_CLASSES);
  const [newClassName, setNewClassName] = useState("");
  const [activeClass, setActiveClass] = useState("Silver");
  const [grid, setGrid] = useState<SeatCell[][]>([]);

  const loadTheaterAndShows = useCallback(async () => {
    if (!theaterId) return;
    setLoadingTheater(true);
    try {
      const [theaterRes, showsRes, catalogRes] = await Promise.all([
        apiRequest<TheaterItem>(`/api/events/theaters/${theaterId}`),
        apiRequest<ShowItem[]>("/api/events"),
        apiRequest<CatalogShowItem[]>("/api/events/catalog?status=AVAILABLE"),
      ]);
      const loadedTheater = theaterRes.data;
      setTheater(loadedTheater);
      setTheaterShows(
        (showsRes.data || []).filter(
          (s) =>
            s.theaterId === loadedTheater.id ||
            s.venue.toLowerCase() === loadedTheater.name.toLowerCase()
        )
      );
      setAvailableCatalog(catalogRes.data || []);
      if (catalogRes.data.length > 0) {
        setSlotCatalogId((prev) => prev || catalogRes.data[0].id);
      }
      if (loadedTheater.screens.length > 0) {
        setSlotScreenId((prev) => prev || loadedTheater.screens[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load theater details"
      );
    } finally {
      setLoadingTheater(false);
    }
  }, [theaterId]);

  useEffect(() => {
    if (!theaterId || !slotScreenId || activeSection !== "schedule") return;
    let cancelled = false;
    apiRequest<{ screen: ScreenItem; seats: SavedScreenSeat[] }>(
      `/api/events/theaters/${theaterId}/screens/${slotScreenId}`
    )
      .then((res) => {
        if (cancelled) return;
        const tiers = Array.from(new Set(res.data.seats.map((s) => s.tier)));
        setScreenClasses(tiers);
        setClassPrices((prev) => {
          const next: Record<string, number> = {};
          tiers.forEach((tier, idx) => {
            next[tier] = prev[tier] || 250 + idx * 150;
          });
          return next;
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [theaterId, slotScreenId, activeSection]);

  const handleDeleteSlot = async (slotId: string) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiRequest<{ deletedCount?: number }>(
        `/api/events/${slotId}`,
        { method: "DELETE" }
      );
      setMessage(
        `Deleted ${res.data.deletedCount ?? 1} slot(s) across all active dates.`
      );
      await loadTheaterAndShows();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete showtime slot"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteShowGroup = async (title: string) => {
    const matching = theaterShows.filter((s) => s.title === title);
    if (matching.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await Promise.all(
        matching.map((s) =>
          apiRequest(`/api/events/${s.id}`, { method: "DELETE" })
        )
      );
      setMessage(
        `Deleted all "${title}" slots across all active dates.`
      );
      await loadTheaterAndShows();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete show slots"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleScheduleWeeklySlots = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!theaterId || !slotCatalogId || !slotScreenId || slotTimes.length === 0) {
      setError("Select a catalog show, screen, and at least one time slot.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiRequest<{ createdCount: number }>(
        `/api/events/theaters/${theaterId}/slots`,
        {
          method: "POST",
          body: JSON.stringify({
            catalogShowId: slotCatalogId,
            screenId: slotScreenId,
            startDate: slotStartDate,
            days: Number(slotDays),
            timeSlots: slotTimes,
            classPrices,
          }),
        }
      );
      setMessage(
        `Created ${res.data.createdCount} showtime slots for ${slotDays} day(s) with per-class pricing.`
      );
      await loadTheaterAndShows();
      setActiveSection("overview");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to schedule show slots"
      );
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!authLoading && user && theaterId) {
      void loadTheaterAndShows();
    }
  }, [authLoading, user, theaterId, loadTheaterAndShows]);

  const initGrid = (
    targetRows = Number(rows),
    targetCols = Number(seatsPerRow),
    savedSeats?: SavedScreenSeat[]
  ) => {
    const safeRows = Math.min(12, Math.max(1, targetRows));
    const safeCols = Math.min(20, Math.max(2, targetCols));
    const savedMap = new Map<string, SavedScreenSeat>();
    if (savedSeats) {
      for (const s of savedSeats) {
        savedMap.set(`${s.gridRow}-${s.gridCol}`, s);
      }
    }

    const nextGrid: SeatCell[][] = [];
    for (let r = 0; r < safeRows; r++) {
      const rowLabel = String.fromCharCode(65 + r);
      const rowCells: SeatCell[] = [];
      for (let c = 1; c <= safeCols; c++) {
        const key = `${r + 1}-${c}`;
        const existing = savedMap.get(key);
        rowCells.push({
          gridRow: r + 1,
          gridCol: c,
          rowLabel,
          selected: savedSeats ? Boolean(existing) : true,
          className: existing?.tier || classes[0] || "Silver",
        });
      }
      nextGrid.push(rowCells);
    }
    setGrid(nextGrid);
  };

  const startCreateScreen = () => {
    setEditingScreenId(null);
    setScreenName("");
    setScreenType("IMAX");
    setRows(5);
    setSeatsPerRow(10);
    setClasses(DEFAULT_CLASSES);
    setActiveClass("Silver");
    setStep(1);
    setError("");
    setMessage("");
    setActiveSection("builder");
  };

  const startEditScreen = async (screenId: string) => {
    if (!theaterId) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const res = await apiRequest<{
        screen: ScreenItem;
        seats: SavedScreenSeat[];
      }>(`/api/events/theaters/${theaterId}/screens/${screenId}`);
      const { screen, seats } = res.data;

      const discoveredClasses = Array.from(
        new Set([...DEFAULT_CLASSES, ...seats.map((s) => s.tier)])
      );
      setClasses(discoveredClasses);
      setActiveClass(discoveredClasses[0] || "Silver");

      setEditingScreenId(screen.id);
      setScreenName(screen.name);
      setScreenType(screen.screenType);
      setRows(screen.rows);
      setSeatsPerRow(screen.seatsPerRow);
      initGrid(screen.rows, screen.seatsPerRow, seats);
      setStep(2);
      setActiveSection("builder");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load screen layout"
      );
    } finally {
      setBusy(false);
    }
  };

  const handleContinueToGrid = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = screenName.trim();
    if (!trimmed) {
      setError("Please enter a screen name before continuing.");
      return;
    }
    if (
      theater?.screens.some(
        (sc) =>
          sc.name.toLowerCase() === trimmed.toLowerCase() &&
          sc.id !== editingScreenId
      )
    ) {
      setError(
        `Screen "${trimmed}" already exists in ${theater.name}. Please choose a different screen name.`
      );
      return;
    }
    setError("");
    initGrid(Number(rows), Number(seatsPerRow));
    setStep(2);
  };

  const getClassStyle = (cls: string) => {
    const idx = classes.indexOf(cls);
    return CLASS_STYLES[(idx >= 0 ? idx : 0) % CLASS_STYLES.length];
  };

  const handleAddClass = () => {
    const trimmed = newClassName.trim();
    if (!trimmed) return;
    if (!classes.includes(trimmed)) {
      setClasses((prev) => [...prev, trimmed]);
    }
    setActiveClass(trimmed);
    setNewClassName("");
  };

  const handleRenameClass = (index: number, nextName: string) => {
    const oldName = classes[index];
    const updated = [...classes];
    updated[index] = nextName;
    setClasses(updated);
    if (activeClass === oldName) setActiveClass(nextName);
    setGrid((prev) =>
      prev.map((row) =>
        row.map((cell) =>
          cell.className === oldName ? { ...cell, className: nextName } : cell
        )
      )
    );
  };

  const handleToggleSeat = (rIdx: number, cIdx: number) => {
    setGrid((prev) =>
      prev.map((row, ri) =>
        ri !== rIdx
          ? row
          : row.map((cell, ci) => {
              if (ci !== cIdx) return cell;
              if (!cell.selected) {
                return { ...cell, selected: true, className: activeClass };
              }
              if (cell.className !== activeClass) {
                return { ...cell, className: activeClass };
              }
              return { ...cell, selected: false };
            })
      )
    );
  };

  const handleRowSelectAll = (rIdx: number, select: boolean) => {
    setGrid((prev) =>
      prev.map((row, ri) =>
        ri !== rIdx
          ? row
          : row.map((cell) => ({
              ...cell,
              selected: select,
              className: select ? activeClass : cell.className,
            }))
      )
    );
  };

  const handleCreateCenterAisle = () => {
    const safeCols = grid[0]?.length || seatsPerRow;
    const mid = Math.floor(safeCols / 2);
    setGrid((prev) =>
      prev.map((row) =>
        row.map((cell, ci) =>
          ci === mid || (safeCols % 2 === 0 && ci === mid - 1)
            ? { ...cell, selected: false }
            : cell
        )
      )
    );
  };

  const handleResizeRows = (nextValue: number) => {
    const safeRows = Math.min(12, Math.max(1, Number.isNaN(nextValue) ? 1 : nextValue));
    setRows(safeRows);
    setGrid((prev) => {
      if (safeRows === prev.length) return prev;
      if (safeRows < prev.length) {
        return prev.slice(0, safeRows);
      }
      const colCount = prev[0]?.length || Math.min(20, Math.max(2, Number(seatsPerRow)));
      const next = [...prev];
      for (let r = prev.length; r < safeRows; r++) {
        const rowLabel = String.fromCharCode(65 + r);
        const newRow: SeatCell[] = [];
        for (let c = 1; c <= colCount; c++) {
          newRow.push({
            gridRow: r + 1,
            gridCol: c,
            rowLabel,
            selected: true,
            className: activeClass || "Silver",
          });
        }
        next.push(newRow);
      }
      return next;
    });
  };

  const handleResizeCols = (nextValue: number) => {
    const safeCols = Math.min(20, Math.max(2, Number.isNaN(nextValue) ? 2 : nextValue));
    setSeatsPerRow(safeCols);
    setGrid((prev) =>
      prev.map((row, rIdx) => {
        if (safeCols === row.length) return row;
        if (safeCols < row.length) {
          return row.slice(0, safeCols);
        }
        const rowLabel = row[0]?.rowLabel || String.fromCharCode(65 + rIdx);
        const rowClass = row.find((c) => c.selected)?.className || activeClass || "Silver";
        const extended = [...row];
        for (let c = row.length + 1; c <= safeCols; c++) {
          extended.push({
            gridRow: rIdx + 1,
            gridCol: c,
            rowLabel,
            selected: true,
            className: rowClass,
          });
        }
        return extended;
      })
    );
  };

  const selectedSeats = grid.flatMap((row, rIdx) => {
    let liveNum = 0;
    return row
      .filter((c) => c.selected)
      .map((c) => {
        liveNum += 1;
        const cIdx = row.indexOf(c);
        return {
          gridRow: c.gridRow ?? rIdx + 1,
          gridCol: c.gridCol ?? cIdx + 1,
          rowLabel: c.rowLabel,
          seatNumber: liveNum,
          seatCode: `${c.rowLabel}${liveNum}`,
          tier: c.className.trim() || "Silver",
        };
      });
  });

  const classCounts = selectedSeats.reduce<Record<string, number>>((acc, s) => {
    acc[s.tier] = (acc[s.tier] || 0) + 1;
    return acc;
  }, {});

  const handleSaveScreen = async () => {
    if (!theaterId || selectedSeats.length === 0) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (editingScreenId) {
        await apiRequest(
          `/api/events/theaters/${theaterId}/screens/${editingScreenId}`,
          {
            method: "PUT",
            body: JSON.stringify({
              name: screenName.trim(),
              screenType,
              rows: Number(rows),
              seatsPerRow: Number(seatsPerRow),
              seats: selectedSeats,
            }),
          }
        );
        setMessage(
          `Updated "${screenName}" (${selectedSeats.length} coordinate seats).`
        );
      } else {
        await apiRequest(`/api/events/theaters/${theaterId}/screens`, {
          method: "POST",
          body: JSON.stringify({
            name: screenName.trim(),
            screenType,
            rows: Number(rows),
            seatsPerRow: Number(seatsPerRow),
            seats: selectedSeats,
          }),
        });
        setMessage(
          `Saved "${screenName}" with ${selectedSeats.length} coordinate seats.`
        );
      }
      setEditingScreenId(null);
      setScreenName("");
      setStep(1);
      await loadTheaterAndShows();
      setActiveSection("overview");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save screen");
    } finally {
      setBusy(false);
    }
  };

  const theaterNav = useMemo<NavItem[]>(
    () => [
      { id: "admin-overview", label: "Admin Overview", href: "/dashboard/admin" },
      {
        id: "theater-current",
        label: theater ? theater.name : "Theater",
        children: [
          { id: "overview", label: "Screens & Shows" },
          { id: "schedule", label: "Schedule Show (1 Week)" },
          { id: "builder", label: "Add / Edit Screen" },
        ],
      },
    ],
    [theater]
  );

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
        Loading Theater Dashboard...
      </div>
    );
  }

  const displayRows = [...grid].reverse();

  return (
    <DashboardShell
      title={theater ? `${theater.name} (${theater.city})` : "Theater Dashboard"}
      subtitle={
        theater?.address ||
        "Manage existing screens, view current shows, and configure seat layouts."
      }
      roleBadge="ADMIN"
      user={user}
      navItems={theaterNav}
      activeSection={activeSection}
      onSelectSection={(id) => {
        if (id === "builder" && activeSection !== "builder") {
          startCreateScreen();
        } else {
          setActiveSection(id);
        }
      }}
      onLogout={logout}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/admin"
          className="text-[13px] font-medium text-[#4b5563] hover:text-[#111827]"
        >
          ← Back to Admin Portal
        </Link>
        {theater && (
          <div className="flex items-center gap-2">
            <Badge tone="blue">{theater.screens.length} Screens</Badge>
            <Badge tone="green">{theaterShows.length} Active Shows</Badge>
          </div>
        )}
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

      {loadingTheater ? (
        <Card>
          <p className="text-[14px] text-[#6b7280]">Loading theater...</p>
        </Card>
      ) : !theater ? (
        <Card>
          <p className="text-[14px] text-[#dc2626]">Theater not found.</p>
          <Button
            className="mt-3"
            variant="outline"
            onClick={() => router.push("/dashboard/admin")}
          >
            Return to Admin Portal
          </Button>
        </Card>
      ) : (
        <>
          {/* DEFAULT VIEW: Existing Screens + Current Shows + Add Screen / Add Show (Coming Soon Caution) */}
          {activeSection === "overview" && (
            <div className="space-y-6">
              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e5e7eb] bg-white p-4 shadow-xs">
                <div>
                  <h2 className="text-[16px] font-bold text-[#111827]">
                    Theater Operations
                  </h2>
                  <p className="text-[13px] text-[#6b7280]">
                    Add or edit screens and inspect shows running in{" "}
                    {theater.name}.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="primary" onClick={startCreateScreen}>
                    + Add Screen
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setError("");
                      setMessage("");
                      setActiveSection("schedule");
                    }}
                  >
                    + Schedule Show (1 Week)
                  </Button>
                </div>
              </div>

              {/* Existing Screens */}
              <div>
                <h3 className="mb-3 text-[16px] font-bold text-[#111827]">
                  Existing Screens ({theater.screens.length})
                </h3>
                {theater.screens.length === 0 ? (
                  <Card>
                    <p className="text-[14px] text-[#6b7280]">
                      No screens added yet. Click <strong>+ Add Screen</strong>{" "}
                      above to configure your first screen.
                    </p>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {theater.screens.map((sc) => (
                      <Card key={sc.id} className="p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-[16px] font-semibold text-[#111827]">
                                {sc.name}
                              </h4>
                              <Badge tone="rose">{sc.screenType}</Badge>
                            </div>
                            <p className="mt-1 text-[13px] text-[#6b7280]">
                              Grid: {sc.rows} rows × {sc.seatsPerRow} cols ·{" "}
                              <strong className="text-[#111827]">
                                {sc.totalSeats} seats
                              </strong>
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() => void startEditScreen(sc.id)}
                          >
                            Edit Screen
                          </Button>
                        </div>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              {/* Current Shows in This Theater — 1-Week BookMyShow Calendar */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[16px] font-bold text-[#111827]">
                    Showtimes Calendar — {theater.name}
                  </h3>
                  <span className="text-[12px] text-[#6b7280]">
                    {theaterShows.length} total scheduled slots
                  </span>
                </div>

                <WeekCalendarStrip
                  selectedDate={selectedDate}
                  onSelectDate={setSelectedDate}
                  showCountsByDate={theaterShows
                    .filter((s) => !nowMs || new Date(s.showTime).getTime() > nowMs)
                    .reduce<Record<string, number>>((acc, s) => {
                      const k = toLocalDateKey(s.showTime);
                      acc[k] = (acc[k] || 0) + 1;
                      return acc;
                    }, {})}
                />

                {(() => {
                  const dayShows = theaterShows.filter(
                    (s) =>
                      toLocalDateKey(s.showTime) === selectedDate &&
                      (!nowMs || new Date(s.showTime).getTime() > nowMs)
                  );

                  if (dayShows.length === 0) {
                    return (
                      <Card>
                        <p className="text-[14px] text-[#6b7280]">
                          No showtimes scheduled for this date. Click{" "}
                          <strong>+ Schedule Show (1 Week)</strong> above to add
                          slots.
                        </p>
                      </Card>
                    );
                  }

                  const grouped = dayShows.reduce<Record<string, ShowItem[]>>(
                    (acc, s) => {
                      acc[s.title] = acc[s.title] || [];
                      acc[s.title].push(s);
                      return acc;
                    },
                    {}
                  );

                  return (
                    <div className="space-y-3">
                      {Object.entries(grouped).map(([title, slots]) => {
                        const first = slots[0];
                        return (
                          <Card key={title} className="relative p-5">
                            <button
                              type="button"
                              disabled={busy}
                              title={`Delete all "${title}" slots across all active dates`}
                              onClick={() => void handleDeleteShowGroup(title)}
                              className="absolute top-3 right-3 flex h-7 w-7 items-center justify-center rounded-full border border-[#e5e7eb] bg-white text-[14px] font-bold text-[#6b7280] hover:border-[#fecaca] hover:bg-[#fef2f2] hover:text-[#dc2626] cursor-pointer"
                            >
                              ×
                            </button>

                            <div className="flex flex-wrap items-center gap-2 pr-8">
                              <h4 className="text-[16px] font-bold text-[#111827]">
                                {title}
                              </h4>
                              <Badge tone="rose">
                                {first.showType || first.category}
                              </Badge>
                              {first.language && (
                                <Badge tone="neutral">{first.language}</Badge>
                              )}
                              {first.durationMinutes && (
                                <span className="text-[12px] text-[#6b7280]">
                                  {first.durationMinutes} mins
                                </span>
                              )}
                            </div>

                            <div className="mt-3 flex flex-wrap gap-2">
                              {slots.map((slot) => (
                                <div
                                  key={slot.id}
                                  className="relative rounded-lg border border-[#10b981] bg-[#ecfdf5] px-3 py-2 pr-7 text-left"
                                >
                                  <button
                                    type="button"
                                    disabled={busy}
                                    title="Delete this showtime slot"
                                    onClick={() => void handleDeleteSlot(slot.id)}
                                    className="absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full text-[12px] font-bold text-[#047857] hover:bg-[#fee2e2] hover:text-[#dc2626] cursor-pointer"
                                  >
                                    ×
                                  </button>
                                  <p className="text-[13px] font-bold text-[#065f46]">
                                    {new Date(slot.showTime).toLocaleTimeString(
                                      [],
                                      { hour: "2-digit", minute: "2-digit" }
                                    )}
                                  </p>
                                  <p className="text-[11px] text-[#047857]">
                                    {slot.screenName || "Main Screen"} ·{" "}
                                    {slot.availableSeats}/{slot.totalSeats}{" "}
                                    seats
                                  </p>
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
            </div>
          )}

          {/* SCHEDULE 1-WEEK SHOW SLOTS */}
          {activeSection === "schedule" && (
            <Card>
              <div className="flex items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                <div>
                  <h2 className="text-[18px] font-bold text-[#111827]">
                    Schedule Show Slots (1-Week &amp; Per-Class Pricing)
                  </h2>
                  <p className="mt-1 text-[13px] text-[#6b7280]">
                    Pick an available movie/show from the catalog, select a
                    screen, set prices per seat class, and generate slots for up
                    to 7 days.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setActiveSection("overview")}
                >
                  Back to Overview
                </Button>
              </div>

              {availableCatalog.length === 0 ? (
                <div className="mt-5 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 text-[13px] text-[#92400e]">
                  No available catalog shows found. Go to{" "}
                  <Link href="/dashboard/admin" className="font-semibold underline">
                    Admin Portal → Publish Show / Movie
                  </Link>{" "}
                  to publish a show first.
                </div>
              ) : theater.screens.length === 0 ? (
                <div className="mt-5 rounded-xl border border-[#fde68a] bg-[#fffbeb] p-4 text-[13px] text-[#92400e]">
                  No screens configured in this theater yet. Click{" "}
                  <strong>+ Add Screen</strong> first.
                </div>
              ) : (
                <form
                  onSubmit={handleScheduleWeeklySlots}
                  className="mt-5 space-y-5"
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Available Show / Movie
                      </label>
                      <select
                        required
                        value={slotCatalogId}
                        onChange={(e) => setSlotCatalogId(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      >
                        {availableCatalog.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title} ({c.showType} · {c.language} ·{" "}
                            {c.durationMinutes}m)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Target Screen
                      </label>
                      <select
                        required
                        value={slotScreenId}
                        onChange={(e) => setSlotScreenId(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      >
                        {theater.screens.map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name} ({sc.screenType} · {sc.totalSeats} seats)
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Start Date
                      </label>
                      <input
                        required
                        type="date"
                        value={slotStartDate}
                        onChange={(e) => setSlotStartDate(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Duration (Days, max 7 = 1 Week)
                      </label>
                      <input
                        required
                        type="number"
                        min={1}
                        max={7}
                        value={slotDays}
                        onChange={(e) => setSlotDays(Number(e.target.value))}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      />
                    </div>
                  </div>

                  {/* Per-Class Pricing */}
                  <div className="rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-4">
                    <p className="text-[13px] font-semibold text-[#111827]">
                      Class-Wise Ticket Pricing (INR)
                    </p>
                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {screenClasses.map((tier) => (
                        <div key={tier}>
                          <label className="mb-1 block text-[12px] font-medium text-[#4b5563]">
                            {tier} Price (INR)
                          </label>
                          <input
                            required
                            type="number"
                            min={1}
                            value={classPrices[tier] ?? 250}
                            onChange={(e) =>
                              setClassPrices((prev) => ({
                                ...prev,
                                [tier]: Number(e.target.value),
                              }))
                            }
                            className="h-9 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[13px] text-[#111827]"
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Daily Showtime Slots */}
                  <div className="rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[#111827]">
                        Daily Showtime Slots ({slotTimes.length} per day ×{" "}
                        {slotDays} days = {slotTimes.length * slotDays} total
                        slots)
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="time"
                          value={newTimeInput}
                          onChange={(e) => setNewTimeInput(e.target.value)}
                          className="h-8 rounded-lg border border-[#d1d5db] bg-white px-2 text-[12px] text-[#111827]"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (newTimeInput && !slotTimes.includes(newTimeInput)) {
                              setSlotTimes((prev) => [...prev, newTimeInput].sort());
                            }
                          }}
                        >
                          + Add Slot
                        </Button>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {slotTimes.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-2 rounded-lg border border-[#d1d5db] bg-white px-3 py-1 text-[13px] font-medium text-[#111827]"
                        >
                          {t}
                          {slotTimes.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setSlotTimes((prev) => prev.filter((x) => x !== t))
                              }
                              className="text-[#dc2626] hover:text-[#991b1b] cursor-pointer"
                            >
                              ×
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                  </div>

                  <Button type="submit" variant="primary" disabled={busy}>
                    {busy
                      ? "Scheduling Slots..."
                      : `Create ${slotTimes.length * slotDays} Weekly Show Slots`}
                  </Button>
                </form>
              )}
            </Card>
          )}

          {/* BUILDER VIEW: Add or Edit Screen */}
          {activeSection === "builder" && (
            <>
              {step === 1 && (
                <Card>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge tone="rose">Step 1 of 2</Badge>
                      <h2 className="text-[18px] font-bold text-[#111827]">
                        {editingScreenId ? "Edit Screen Info" : "Add New Screen"}
                      </h2>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setActiveSection("overview")}
                    >
                      Cancel
                    </Button>
                  </div>
                  <p className="mt-1 text-[13px] text-[#6b7280]">
                    Name your screen and choose its grid dimensions, then click
                    Continue to design seat classes and coordinates.
                  </p>

                  <form
                    onSubmit={handleContinueToGrid}
                    className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2"
                  >
                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Screen Name
                      </label>
                      <input
                        required
                        type="text"
                        placeholder="e.g. Screen 1 - IMAX"
                        value={screenName}
                        onChange={(e) => setScreenName(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Screen Type
                      </label>
                      <select
                        value={screenType}
                        onChange={(e) => setScreenType(e.target.value)}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      >
                        <option value="IMAX">IMAX</option>
                        <option value="DOLBY_ATMOS">Dolby Atmos</option>
                        <option value="STANDARD">Standard 2D</option>
                        <option value="4DX">4DX</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Rows (A, B, C...)
                      </label>
                      <input
                        required
                        type="number"
                        min={1}
                        max={12}
                        value={rows}
                        onChange={(e) => setRows(Number(e.target.value))}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[13px] font-medium text-[#374151]">
                        Seats per Row
                      </label>
                      <input
                        required
                        type="number"
                        min={2}
                        max={20}
                        value={seatsPerRow}
                        onChange={(e) => setSeatsPerRow(Number(e.target.value))}
                        className="h-10 w-full rounded-lg border border-[#d1d5db] bg-white px-3 text-[14px] text-[#111827]"
                      />
                    </div>

                    <div className="md:col-span-2 pt-2">
                      <Button type="submit" variant="primary">
                        Continue to Seat Grid →
                      </Button>
                    </div>
                  </form>
                </Card>
              )}

              {step === 2 && (
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="rose">
                          {editingScreenId ? "Editing Screen" : "Step 2 of 2"}
                        </Badge>
                        <h2 className="text-[18px] font-bold text-[#111827]">
                          {screenName} ({screenType})
                        </h2>
                      </div>
                      <p className="mt-1 text-[13px] text-[#6b7280]">
                        Select a class below, then click seats on the grid.
                        Deselected seats leave coordinate gaps while live seats
                        renumber consecutively from 1.
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setStep(1)}
                      >
                        ← Edit Screen Info
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setActiveSection("overview")}
                      >
                        Back to List
                      </Button>
                    </div>
                  </div>

                  {/* Class Selector Bar */}
                  <div className="mt-5 rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-4">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                      <div>
                        <p className="text-[13px] font-semibold text-[#111827]">
                          1. Select Seat Class (click to activate, or edit name)
                        </p>
                        <p className="text-[12px] text-[#6b7280]">
                          Active Class:{" "}
                          <strong className="text-[#e11d48]">
                            {activeClass}
                          </strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={newClassName}
                          onChange={(e) => setNewClassName(e.target.value)}
                          placeholder="Add class (e.g. VIP)"
                          className="h-8 rounded-lg border border-[#d1d5db] bg-white px-2.5 text-[12px] text-[#111827]"
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleAddClass}
                        >
                          + Add Class
                        </Button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2">
                      {classes.map((cls, idx) => {
                        const isActive = activeClass === cls;
                        return (
                          <div
                            key={idx}
                            onClick={() => setActiveClass(cls)}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 cursor-pointer ${
                              isActive
                                ? "border-[#f84464] bg-white ring-2 ring-[#f84464]/20"
                                : "border-[#d1d5db] bg-white"
                            }`}
                          >
                            <span
                              className={`h-3 w-3 rounded-full border ${getClassStyle(
                                cls
                              )}`}
                            />
                            <input
                              type="text"
                              value={cls}
                              onChange={(e) =>
                                handleRenameClass(idx, e.target.value)
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                setActiveClass(cls);
                              }}
                              className="w-24 bg-transparent text-[13px] font-semibold text-[#111827] focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quick Grid Helpers */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-white px-2.5 py-1 text-[12px] font-medium text-[#374151]">
                        <span>Rows</span>
                        <input
                          type="number"
                          min={1}
                          max={12}
                          value={rows}
                          onChange={(e) => handleResizeRows(Number(e.target.value))}
                          className="w-12 bg-transparent text-center font-semibold text-[#111827] focus:outline-none"
                        />
                      </label>
                      <label className="flex items-center gap-1.5 rounded-lg border border-[#d1d5db] bg-white px-2.5 py-1 text-[12px] font-medium text-[#374151]">
                        <span>Columns</span>
                        <input
                          type="number"
                          min={2}
                          max={20}
                          value={seatsPerRow}
                          onChange={(e) => handleResizeCols(Number(e.target.value))}
                          className="w-12 bg-transparent text-center font-semibold text-[#111827] focus:outline-none"
                        />
                      </label>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCreateCenterAisle}
                      >
                        Create Center Aisle
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => initGrid(Number(rows), Number(seatsPerRow))}
                      >
                        Reset All Seats
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {Object.entries(classCounts).map(([cls, count]) => (
                        <Badge key={cls} tone="neutral">
                          {cls}: {count}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  {/* Single-row Coordinate Seat Grid */}
                  <div className="mt-6 overflow-x-auto pb-2">
                    <div className="mx-auto w-max space-y-1.5">
                      {displayRows.map((row) => {
                        const originalRowIdx = grid.findIndex(
                          (r) => r[0]?.rowLabel === row[0]?.rowLabel
                        );
                        const rowLabel = row[0]?.rowLabel || "";
                        const allSelected = row.every((c) => c.selected);

                        return (
                          <div
                            key={rowLabel}
                            className="flex flex-nowrap items-center gap-2"
                          >
                            <span className="w-5 shrink-0 text-center text-[12px] font-bold text-[#111827]">
                              {rowLabel}
                            </span>

                            <div className="flex flex-nowrap gap-1">
                              {(() => {
                                let liveNum = 0;
                                return row.map((cell, cIdx) => {
                                  const code = cell.selected
                                    ? `${cell.rowLabel}${++liveNum}`
                                    : "·";
                                  return (
                                    <button
                                      key={`${rowLabel}-col-${cIdx}`}
                                      type="button"
                                      onClick={() =>
                                        handleToggleSeat(originalRowIdx, cIdx)
                                      }
                                      title={
                                        cell.selected
                                          ? `${code} (${cell.className}) — Coord (${cell.rowLabel}, col ${cell.gridCol})`
                                          : `Empty coordinate (${cell.rowLabel}, col ${cell.gridCol}) — Click to enable as ${activeClass}`
                                      }
                                      className={`flex h-7 w-9 shrink-0 items-center justify-center rounded border text-[10px] font-semibold transition-colors cursor-pointer ${
                                        cell.selected
                                          ? getClassStyle(cell.className)
                                          : "border-dashed border-[#d1d5db] bg-[#f9fafb] text-[#9ca3af]"
                                      }`}
                                    >
                                      {code}
                                    </button>
                                  );
                                });
                              })()}
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                handleRowSelectAll(originalRowIdx, !allSelected)
                              }
                              className="w-16 shrink-0 text-left text-[11px] font-medium text-[#6b7280] hover:text-[#111827] cursor-pointer"
                            >
                              {allSelected ? "Clear row" : "Fill row"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Theater Screen SVG at BOTTOM */}
                  <div className="mt-8 flex flex-col items-center">
                    <svg
                      viewBox="0 0 600 48"
                      className="w-full max-w-[520px]"
                      aria-label="Theater Screen"
                    >
                      <defs>
                        <linearGradient
                          id="screenGlow"
                          x1="0%"
                          y1="0%"
                          x2="100%"
                          y2="0%"
                        >
                          <stop offset="0%" stopColor="#fecdd3" />
                          <stop offset="50%" stopColor="#f84464" />
                          <stop offset="100%" stopColor="#fecdd3" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M 30 34 Q 300 4 570 34"
                        fill="none"
                        stroke="url(#screenGlow)"
                        strokeWidth="6"
                        strokeLinecap="round"
                      />
                      <path
                        d="M 55 40 Q 300 14 545 40"
                        fill="none"
                        stroke="#e5e7eb"
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                    <p className="mt-1 text-[11px] font-semibold tracking-widest text-[#6b7280] uppercase">
                      All eyes this way please — Theater Screen
                    </p>
                  </div>

                  {/* Save Bar */}
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#e5e7eb] pt-4">
                    <p className="text-[13px] text-[#4b5563]">
                      Total Coordinates Selected:{" "}
                      <strong className="text-[#111827]">
                        {selectedSeats.length}
                      </strong>
                    </p>
                    <Button
                      variant="primary"
                      disabled={busy || selectedSeats.length === 0}
                      onClick={() => void handleSaveScreen()}
                    >
                      {busy
                        ? "Saving Screen..."
                        : editingScreenId
                        ? `Update Screen (${selectedSeats.length} Seats)`
                        : `Save Screen (${selectedSeats.length} Seats)`}
                    </Button>
                  </div>
                </Card>
              )}
            </>
          )}
        </>
      )}
    </DashboardShell>
  );
}

export default function TheaterDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
          Loading Theater Dashboard...
        </div>
      }
    >
      <TheaterDashboardContent />
    </Suspense>
  );
}

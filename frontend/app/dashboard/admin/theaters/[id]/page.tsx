"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { DashboardShell, NavItem } from "@/components/DashboardShell";
import { Badge, Button, Card } from "@/components/ui";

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

interface SeatCell {
  gridRow: number;
  gridCol: number;
  rowLabel: string;
  selected: boolean;
  className: string;
}

const THEATER_NAV: NavItem[] = [
  { id: "builder", label: "Add Screen & Layout" },
  { id: "screens", label: "Existing Screens" },
];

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

  const [activeSection, setActiveSection] = useState("builder");
  const [theater, setTheater] = useState<TheaterItem | null>(null);
  const [loadingTheater, setLoadingTheater] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // Step 1: Screen Name & Dimensions -> Continue
  const [step, setStep] = useState<1 | 2>(1);
  const [screenName, setScreenName] = useState("");
  const [screenType, setScreenType] = useState("IMAX");
  const [rows, setRows] = useState(5);
  const [seatsPerRow, setSeatsPerRow] = useState(10);

  // Step 2: Class & Coordinate Grid Builder
  const [classes, setClasses] = useState<string[]>(DEFAULT_CLASSES);
  const [newClassName, setNewClassName] = useState("");
  const [activeClass, setActiveClass] = useState("Silver");
  const [grid, setGrid] = useState<SeatCell[][]>([]);

  const loadTheater = useCallback(async () => {
    if (!theaterId) return;
    setLoadingTheater(true);
    try {
      const res = await apiRequest<TheaterItem>(
        `/api/events/theaters/${theaterId}`
      );
      setTheater(res.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load theater details"
      );
    } finally {
      setLoadingTheater(false);
    }
  }, [theaterId]);

  useEffect(() => {
    if (!authLoading && user && theaterId) {
      void loadTheater();
    }
  }, [authLoading, user, theaterId, loadTheater]);

  const initGrid = () => {
    const safeRows = Math.min(12, Math.max(1, Number(rows)));
    const safeCols = Math.min(20, Math.max(2, Number(seatsPerRow)));
    const nextGrid: SeatCell[][] = [];
    for (let r = 0; r < safeRows; r++) {
      const rowLabel = String.fromCharCode(65 + r);
      const rowCells: SeatCell[] = [];
      for (let c = 1; c <= safeCols; c++) {
        rowCells.push({
          gridRow: r + 1,
          gridCol: c,
          rowLabel,
          selected: true,
          className: classes[0] || "Silver",
        });
      }
      nextGrid.push(rowCells);
    }
    setGrid(nextGrid);
  };

  const handleContinueToGrid = (e: React.FormEvent) => {
    e.preventDefault();
    if (!screenName.trim()) {
      setError("Please enter a screen name before continuing.");
      return;
    }
    setError("");
    initGrid();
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
              // If unselected, select it with activeClass; if selected with different class, paint it; if same class, unselect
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

  const selectedSeats = grid.flatMap((row, rIdx) => {
    let liveNum = 0;
    return row
      .filter((c) => c.selected)
      .map((c, _i) => {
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
      setScreenName("");
      setStep(1);
      await loadTheater();
      setActiveSection("screens");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save screen");
    } finally {
      setBusy(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f5f7] text-[#6b7280]">
        Loading Theater Dashboard...
      </div>
    );
  }

  // Render rows in reverse order so Row A is closest to the Theater Screen SVG at the bottom
  const displayRows = [...grid].reverse();

  return (
    <DashboardShell
      title={theater ? `${theater.name} (${theater.city})` : "Theater Dashboard"}
      subtitle={
        theater?.address ||
        "Configure screens, seat classes, and coordinate layouts."
      }
      roleBadge="ADMIN"
      user={user}
      navItems={THEATER_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
      onLogout={logout}
    >
      <div className="mb-5 flex items-center justify-between">
        <Link
          href="/dashboard/admin"
          className="text-[13px] font-medium text-[#4b5563] hover:text-[#111827]"
        >
          ← Back to Admin Portal
        </Link>
        {theater && (
          <Badge tone="blue">{theater.screens.length} Screens Configured</Badge>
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
          {activeSection === "builder" && (
            <>
              {/* STEP 1: Enter Screen Name -> Continue */}
              {step === 1 && (
                <Card>
                  <div className="flex items-center gap-2">
                    <Badge tone="rose">Step 1 of 2</Badge>
                    <h2 className="text-[18px] font-bold text-[#111827]">
                      Add New Screen
                    </h2>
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

              {/* STEP 2: Interactive Coordinate Grid + Bottom Theater Screen SVG */}
              {step === 2 && (
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge tone="rose">Step 2 of 2</Badge>
                        <h2 className="text-[18px] font-bold text-[#111827]">
                          {screenName} ({screenType})
                        </h2>
                      </div>
                      <p className="mt-1 text-[13px] text-[#6b7280]">
                        Select a class below, then click or check seats on the
                        grid. Coordinates are stored by row (A, B, C...) and
                        seat number.
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setStep(1)}
                    >
                      ← Edit Screen Info
                    </Button>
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
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleCreateCenterAisle}
                      >
                        Create Center Aisle
                      </Button>
                      <Button size="sm" variant="outline" onClick={initGrid}>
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

                  {/* Coordinate Seat Grid (Row A at bottom near Screen) */}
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
                        : `Save Screen (${selectedSeats.length} Seats)`}
                    </Button>
                  </div>
                </Card>
              )}
            </>
          )}

          {activeSection === "screens" && (
            <div className="space-y-3">
              {theater.screens.length === 0 ? (
                <Card>
                  <p className="text-[14px] text-[#6b7280]">
                    No screens added yet. Use &ldquo;Add Screen &amp;
                    Layout&rdquo; to create your first screen.
                  </p>
                </Card>
              ) : (
                theater.screens.map((sc) => (
                  <Card key={sc.id} className="p-5">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[16px] font-semibold text-[#111827]">
                            {sc.name}
                          </h3>
                          <Badge tone="rose">{sc.screenType}</Badge>
                        </div>
                        <p className="mt-1 text-[13px] text-[#6b7280]">
                          Grid: {sc.rows} rows × {sc.seatsPerRow} cols ·{" "}
                          <strong>{sc.totalSeats} active seats</strong>
                        </p>
                      </div>
                      <Link href="/dashboard/admin">
                        <Button size="sm" variant="outline">
                          Schedule Showtime
                        </Button>
                      </Link>
                    </div>
                  </Card>
                ))
              )}
            </div>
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

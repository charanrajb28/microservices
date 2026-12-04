"use client";

import React from "react";

export function toLocalDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getWeekDays(daysCount = 7) {
  const today = new Date();
  return Array.from({ length: daysCount }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    return {
      key: toLocalDateKey(d),
      weekday: d
        .toLocaleDateString("en-US", { weekday: "short" })
        .toUpperCase(),
      dayNum: String(d.getDate()).padStart(2, "0"),
      month: d
        .toLocaleDateString("en-US", { month: "short" })
        .toUpperCase(),
    };
  });
}

interface WeekCalendarStripProps {
  selectedDate: string; // 'ALL' or 'YYYY-MM-DD'
  onSelectDate: (dateKey: string) => void;
  showCountsByDate?: Record<string, number>;
}

export function WeekCalendarStrip({
  selectedDate,
  onSelectDate,
  showCountsByDate,
}: WeekCalendarStripProps) {
  const [days, setDays] = React.useState<ReturnType<typeof getWeekDays>>([]);

  React.useEffect(() => {
    setDays(getWeekDays(7));
  }, []);

  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1">
      {days.map((d) => {
        const active = selectedDate === d.key;
        const count = showCountsByDate?.[d.key];
        return (
          <button
            key={d.key}
            type="button"
            onClick={() => onSelectDate(d.key)}
            className={`flex h-16 min-w-[64px] shrink-0 flex-col items-center justify-center rounded-xl border px-3 transition-colors cursor-pointer ${
              active
                ? "border-[#f84464] bg-[#f84464] text-white"
                : "border-[#e5e7eb] bg-white text-[#111827] hover:bg-[#f9fafb]"
            }`}
          >
            <span
              className={`text-[10px] font-semibold uppercase ${
                active ? "text-white/90" : "text-[#6b7280]"
              }`}
            >
              {d.weekday}
            </span>
            <span className="text-[16px] font-bold leading-tight">
              {d.dayNum}
            </span>
            <span
              className={`text-[10px] font-medium ${
                active ? "text-white/90" : "text-[#6b7280]"
              }`}
            >
              {typeof count === "number" ? `${count} shows` : d.month}
            </span>
          </button>
        );
      })}
    </div>
  );
}

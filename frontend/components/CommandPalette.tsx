"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { API_URL } from "@/lib/api";
import { CategoryIconTile } from "@/components/ui";

interface PaletteShow {
  id: string;
  title: string;
  category: string;
  city: string;
  venue: string;
  price: number;
  currency: string;
  availableSeats: number;
}

interface PaletteItem {
  id: string;
  label: string;
  subtitle: string;
  shortcut?: string;
  category?: string;
  href: string;
}

interface CommandPaletteContextValue {
  open: boolean;
  openPalette: () => void;
  closePalette: () => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextValue>({
  open: false,
  openPalette: () => {},
  closePalette: () => {},
});

export function useCommandPalette() {
  return useContext(CommandPaletteContext);
}

const STATIC_COMMANDS: PaletteItem[] = [
  {
    id: "nav-home",
    label: "Browse Movies & Live Shows",
    subtitle: "Discover listings by city and category",
    shortcut: "G H",
    category: "MOVIES",
    href: "/",
  },
  {
    id: "nav-seatmap",
    label: "Open Seat Map & Checkout",
    subtitle: "Lock seats with Valkey TTL and pay via Kafka Saga",
    shortcut: "G S",
    category: "CONCERT",
    href: "/dashboard/user?tab=seatmap",
  },
  {
    id: "nav-tickets",
    label: "My Tickets & QR Passes",
    subtitle: "View confirmed passes or cancel bookings",
    shortcut: "G T",
    category: "COMEDY",
    href: "/dashboard/user?tab=tickets",
  },
  {
    id: "nav-payments",
    label: "Payment History",
    subtitle: "Track charges, failures, and Saga refunds",
    shortcut: "G P",
    category: "TECH",
    href: "/dashboard/user?tab=payments",
  },
  {
    id: "nav-admin",
    label: "Admin Studio",
    subtitle: "Publish movies/shows, manage inventory, inspect revenue",
    shortcut: "G A",
    category: "THEATER",
    href: "/dashboard/admin",
  },
  {
    id: "nav-login",
    label: "Sign In or Create Account",
    subtitle: "Authenticate or register a new ShowBook account",
    shortcut: "G L",
    category: "TECH",
    href: "/login",
  },
];

export function CommandPaletteProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [shows, setShows] = useState<PaletteShow[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const openPalette = useCallback(() => {
    setOpen(true);
    setQuery("");
    setActiveIndex(0);
  }, []);

  const closePalette = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
        setQuery("");
        setActiveIndex(0);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    fetch(`${API_URL}/api/events`)
      .then((res) => res.json())
      .then((json: { success?: boolean; data?: PaletteShow[] }) => {
        if (!cancelled && json?.success && Array.isArray(json.data)) {
          setShows(json.data.slice(0, 12));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const showItems: PaletteItem[] = shows.map((s) => ({
      id: `show-${s.id}`,
      label: s.title,
      subtitle: `${s.category} · ${s.venue}, ${s.city} · ${s.currency} ${s.price}`,
      shortcut: `${s.availableSeats} left`,
      category: s.category,
      href: `/dashboard/user?showId=${s.id}`,
    }));

    const combined = [...showItems, ...STATIC_COMMANDS];
    if (!q) return combined.slice(0, 9);

    return combined
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q)
      )
      .slice(0, 9);
  }, [query, shows]);

  const navigateTo = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router]
  );

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) =>
        items.length ? (prev - 1 + items.length) % items.length : 0
      );
    } else if (e.key === "Enter" && items[activeIndex]) {
      e.preventDefault();
      navigateTo(items[activeIndex].href);
    }
  };

  return (
    <CommandPaletteContext.Provider
      value={{ open, openPalette, closePalette }}
    >
      {children}
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 px-4 pt-20 backdrop-blur-sm"
          onClick={closePalette}
        >
          <div
            className="w-full max-w-[640px] overflow-hidden rounded-[16px] border border-[#242728] bg-[#0d0d0d]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top window bar + search input */}
            <div className="flex items-center gap-3 border-b border-[#242728] px-4 py-3">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff6161]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#ffc533]/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#59d499]/70" />
              </div>
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
                onKeyDown={handleInputKeyDown}
                placeholder="Search movies, concerts, venues, or jump to a portal..."
                className="w-full bg-transparent text-[15px] text-[#f4f4f6] placeholder-[#6a6b6c] focus:outline-none"
              />
              <button
                type="button"
                onClick={closePalette}
                className="keycap shrink-0 cursor-pointer"
              >
                Esc
              </button>
            </div>

            {/* Results list */}
            <div className="max-h-[380px] overflow-y-auto p-2">
              {items.length === 0 ? (
                <div className="px-4 py-8 text-center text-[14px] text-[#9c9c9d]">
                  No matching shows or commands for &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <div className="space-y-0.5">
                  {items.map((item, idx) => {
                    const isActive = idx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => navigateTo(item.href)}
                        className={`flex w-full items-center justify-between gap-3 rounded-[6px] px-2.5 py-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? "bg-[#121212] text-[#ffffff]"
                            : "bg-transparent text-[#cdcdcd]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CategoryIconTile
                            category={item.category || "TECH"}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-medium text-[#f4f4f6]">
                              {item.label}
                            </p>
                            <p className="truncate text-[12px] text-[#9c9c9d]">
                              {item.subtitle}
                            </p>
                          </div>
                        </div>
                        {item.shortcut && (
                          <span className="keycap shrink-0">
                            {item.shortcut}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Bottom hint bar */}
            <div className="flex items-center justify-between border-t border-[#242728] bg-[#101111] px-4 py-2 text-[12px] text-[#9c9c9d]">
              <span>ShowBook Command Navigation</span>
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1">
                  <span className="keycap">↑</span>
                  <span className="keycap">↓</span>
                  Navigate
                </span>
                <span className="flex items-center gap-1">
                  <span className="keycap">⏎</span>
                  Open
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </CommandPaletteContext.Provider>
  );
}

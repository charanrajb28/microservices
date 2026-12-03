"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AuthUser, clearStoredAuth, getStoredAuth } from "@/lib/api";
import { Button } from "@/components/ui";

const NAV_LINKS = [
  { href: "/", label: "Movies & Shows" },
  { href: "/dashboard/user?tab=seatmap", label: "Book Seats" },
  { href: "/dashboard/user?tab=tickets", label: "My Tickets" },
  { href: "/dashboard/admin", label: "Admin Portal" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const stored = getStoredAuth();
    setUser(stored?.user || null);
  }, [pathname]);

  const handleLogout = () => {
    clearStoredAuth();
    setUser(null);
    setMobileOpen(false);
    router.push("/login");
  };

  const portalHref = user?.roles.includes("ADMIN")
    ? "/dashboard/admin"
    : "/dashboard/user";

  return (
    <header className="sticky top-0 z-40 border-b border-[#e5e7eb] bg-white">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-4 sm:px-6">
        {/* Left: Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e5e7eb] bg-white text-[#111827] md:hidden cursor-pointer"
          >
            {mobileOpen ? "✕" : "☰"}
          </button>

          <Link href="/" className="flex items-center gap-2">
            <span className="text-[22px] font-bold tracking-tight text-[#111827]">
              Show<span className="text-[#f84464]">Book</span>
            </span>
          </Link>
        </div>

        {/* Center: Navigation Links */}
        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((item) => {
            const basePath = item.href.split("?")[0];
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === basePath && item.href === pathname;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 text-[14px] font-medium transition-colors ${
                  isActive
                    ? "bg-[#fff1f2] text-[#e11d48]"
                    : "text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Auth / Portal CTA */}
        <div className="flex items-center gap-2.5">
          {user ? (
            <>
              <span className="hidden text-[13px] font-medium text-[#6b7280] lg:inline">
                Hi, {user.fullName.split(" ")[0]}
              </span>
              <Link href={portalHref}>
                <Button size="sm" variant="primary">
                  My Portal
                </Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                onClick={handleLogout}
                className="hidden sm:inline-flex"
              >
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden sm:inline-flex">
                <Button size="sm" variant="outline">
                  Sign in
                </Button>
              </Link>
              <Link href="/login?mode=register">
                <Button size="sm" variant="primary">
                  Register
                </Button>
              </Link>
            </>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#e5e7eb] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-[14px] font-medium text-[#111827] hover:bg-[#f3f4f6]"
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-2 rounded-lg border border-[#e5e7eb] px-3 py-2 text-left text-[14px] font-medium text-[#dc2626]"
              >
                Sign out ({user.email})
              </button>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-2 rounded-lg border border-[#e5e7eb] px-3 py-2 text-[14px] font-medium text-[#111827]"
              >
                Sign in / Create Account
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

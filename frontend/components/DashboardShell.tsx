"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AuthUser } from "@/lib/api";
import { Navbar } from "@/components/Navbar";
import { Badge, Button } from "@/components/ui";

export interface NavItem {
  id: string;
  label: string;
}

interface DashboardShellProps {
  title: string;
  subtitle: string;
  roleBadge: "USER" | "ADMIN";
  user: AuthUser;
  navItems: NavItem[];
  activeSection: string;
  onSelectSection: (id: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  roleBadge,
  user,
  navItems,
  activeSection,
  onSelectSection,
  onLogout,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f5f7] text-[#111827]">
      <Navbar />

      <div className="mx-auto flex w-full max-w-[1240px] flex-1 flex-col md:flex-row">
        {/* Mobile section bar */}
        <div className="flex items-center justify-between border-b border-[#e5e7eb] bg-white px-4 py-3 md:hidden">
          <div>
            <p className="text-[14px] font-semibold text-[#111827]">{title}</p>
            <p className="text-[12px] text-[#6b7280]">{user.email}</p>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setSidebarOpen((p) => !p)}
          >
            {sidebarOpen ? "Close Menu" : "Portal Menu"}
          </Button>
        </div>

        {/* Left Light Sidebar */}
        <aside
          className={`${
            sidebarOpen ? "block" : "hidden"
          } w-full shrink-0 border-b border-[#e5e7eb] bg-white p-4 md:block md:w-64 md:border-b-0 md:border-r`}
        >
          <div className="mb-5 rounded-xl border border-[#e5e7eb] bg-[#f8fafc] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[14px] font-semibold text-[#111827]">
                {user.fullName}
              </span>
              <Badge tone={roleBadge === "ADMIN" ? "blue" : "green"}>
                {roleBadge}
              </Badge>
            </div>
            <p className="mt-1 truncate text-[12px] text-[#6b7280]">
              {user.email}
            </p>
          </div>

          <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
            Menu
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = item.id === activeSection;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-[14px] font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-[#fff1f2] text-[#e11d48]"
                      : "text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-[#e5e7eb] pt-4">
            <p className="mb-2 px-2 text-[11px] font-semibold tracking-wider text-[#6b7280] uppercase">
              Quick Links
            </p>
            <div className="space-y-1">
              <Link
                href="/"
                className="block rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
              >
                ← Movies &amp; Shows Home
              </Link>
              {roleBadge === "ADMIN" ? (
                <Link
                  href="/dashboard/user"
                  className="block rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
                >
                  Customer Booking View
                </Link>
              ) : (
                <Link
                  href="/dashboard/admin"
                  className="block rounded-lg px-3 py-1.5 text-[13px] font-medium text-[#4b5563] hover:bg-[#f3f4f6] hover:text-[#111827]"
                >
                  Admin Portal
                </Link>
              )}
              <button
                type="button"
                onClick={onLogout}
                className="w-full rounded-lg px-3 py-1.5 text-left text-[13px] font-medium text-[#dc2626] hover:bg-[#fef2f2] cursor-pointer"
              >
                Sign out
              </button>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 px-4 py-8 sm:px-8">
          <div className="mb-6 border-b border-[#e5e7eb] pb-5">
            <h1 className="text-[24px] font-semibold tracking-tight text-[#111827]">
              {title}
            </h1>
            <p className="mt-1 text-[14px] text-[#6b7280]">{subtitle}</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import Link from 'next/link';
import { AuthUser } from '../lib/api';
import { Badge, Button } from './ui';

export interface SidebarNavItem {
  id: string;
  label: string;
}

export function DashboardShell({
  title,
  user,
  onLogout,
  navItems = [],
  activeSection,
  onSelectSection,
  children,
}: {
  title: string;
  user: AuthUser;
  onLogout: () => void;
  navItems?: SidebarNavItem[];
  activeSection?: string;
  onSelectSection?: (id: string) => void;
  children: React.ReactNode;
}) {
  const isAdmin = user.roles.includes('ADMIN');

  return (
    <div className="min-h-screen bg-[#fffefb] text-[#201515]">
      {/* Zapier nav-bar */}
      <header className="sticky top-0 z-20 border-b border-[#c5c0b1] bg-[#fffefb]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-3">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2">
              <span className="inline-block h-3 w-3 rounded-[2px] bg-[#ff4f00]" />
              <span className="text-[20px] font-bold tracking-[-0.5px] text-[#201515]">
                showbook
              </span>
            </Link>
            <span className="hidden h-4 w-px bg-[#c5c0b1] sm:inline-block" />
            <h1 className="hidden text-[16px] font-normal text-[#605d52] sm:block">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-[16px] font-medium text-[#201515]">{user.fullName}</span>
              {user.roles.map((r) => (
                <Badge key={r} tone={r === 'ADMIN' ? 'orange' : 'cream'}>
                  {r}
                </Badge>
              ))}
            </div>
            <Button variant="tertiary" size="sm" onClick={onLogout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1280px] flex-col lg:flex-row">
        {/* Sidebar (ex-app-shell-row) */}
        <aside className="border-b border-[#c5c0b1] bg-[#f8f4f0] px-4 py-5 lg:min-h-[calc(100vh-65px)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
          {navItems.length > 0 && (
            <div>
              <p className="px-3 text-[12px] font-medium uppercase tracking-[1px] text-[#939084]">
                Navigation
              </p>
              <nav className="mt-2.5 flex flex-wrap gap-1.5 lg:flex-col">
                {navItems.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectSection?.(item.id)}
                      className={`flex items-center gap-2.5 rounded-[6px] px-3 py-2.5 text-left text-[15px] transition-colors ${
                        isActive
                          ? 'border border-[#201515] bg-[#fffefb] font-semibold text-[#201515]'
                          : 'border border-transparent font-normal text-[#605d52] hover:bg-[#fffefb] hover:text-[#201515]'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isActive ? 'bg-[#ff4f00]' : 'bg-[#c5c0b1]'
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          )}

          {/* Portal Switcher */}
          <div className="mt-6 hidden border-t border-[#c5c0b1] pt-5 lg:block">
            <p className="px-3 text-[12px] font-medium uppercase tracking-[1px] text-[#939084]">
              Portals
            </p>
            <div className="mt-2 flex flex-col gap-1 text-[15px]">
              <Link
                href="/dashboard/user"
                className="rounded-[6px] px-3 py-2 text-[#605d52] hover:bg-[#fffefb] hover:text-[#201515]"
              >
                User Booking Portal
              </Link>
              {isAdmin && (
                <Link
                  href="/dashboard/admin"
                  className="rounded-[6px] px-3 py-2 text-[#605d52] hover:bg-[#fffefb] hover:text-[#201515]"
                >
                  Admin Console
                </Link>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-6 py-8 lg:px-10">{children}</main>
      </div>
    </div>
  );
}

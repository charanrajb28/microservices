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
  const isLibrarian = user.roles.includes('LIBRARIAN') || isAdmin;

  return (
    <div className="min-h-screen bg-white text-[#171717]">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[#ededed] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3ecf8e]" />
              <span className="text-[16px] font-medium tracking-[-0.32px] text-[#171717]">
                campuslib
              </span>
            </Link>
            <span className="hidden h-4 w-px bg-[#dfdfdf] sm:inline-block" />
            <h1 className="hidden text-[14px] font-normal text-[#707070] sm:block">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-[14px] font-normal text-[#171717]">{user.fullName}</span>
              {user.roles.map((r) => (
                <Badge key={r} tone="slate">
                  {r}
                </Badge>
              ))}
            </div>
            <Button variant="secondary" onClick={onLogout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1440px] flex-col lg:flex-row">
        {/* Left Side Menu */}
        <aside className="border-b border-[#ededed] bg-[#fafafa] px-4 py-4 lg:min-h-[calc(100vh-61px)] lg:w-60 lg:shrink-0 lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
          {navItems.length > 0 && (
            <div>
              <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-[#9a9a9a]">
                Menu
              </p>
              <nav className="mt-2 flex flex-wrap gap-1 lg:flex-col">
                {navItems.map((item) => {
                  const isActive = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectSection?.(item.id)}
                      className={`flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-left text-[14px] transition-colors ${
                        isActive
                          ? 'border border-[#dfdfdf] bg-white font-medium text-[#171717] shadow-[0_1px_2px_rgba(0,0,0,0.04)]'
                          : 'border border-transparent font-normal text-[#707070] hover:bg-[#efefef] hover:text-[#171717]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          isActive ? 'bg-[#3ecf8e]' : 'bg-[#d4d4d4]'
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
          <div className="mt-6 hidden border-t border-[#ededed] pt-5 lg:block">
            <p className="px-2.5 text-[11px] font-medium uppercase tracking-wider text-[#9a9a9a]">
              Portals
            </p>
            <div className="mt-2 flex flex-col gap-1 text-[13px]">
              <Link
                href="/dashboard/student"
                className="rounded-[6px] px-2.5 py-1.5 text-[#707070] hover:bg-[#efefef] hover:text-[#171717]"
              >
                Student Portal
              </Link>
              {isLibrarian && (
                <Link
                  href="/dashboard/librarian"
                  className="rounded-[6px] px-2.5 py-1.5 text-[#707070] hover:bg-[#efefef] hover:text-[#171717]"
                >
                  Librarian Desk
                </Link>
              )}
              {isAdmin && (
                <Link
                  href="/dashboard/admin"
                  className="rounded-[6px] px-2.5 py-1.5 text-[#707070] hover:bg-[#efefef] hover:text-[#171717]"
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

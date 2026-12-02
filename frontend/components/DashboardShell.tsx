'use client';

import React from 'react';
import { AuthUser } from '../lib/api';
import { Badge, Button } from './ui';

export function DashboardShell({
  title,
  user,
  onLogout,
  children,
}: {
  title: string;
  user: AuthUser;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-white text-[#111111]">
      {/* Utility Bar */}
      <div className="bg-[#f5f5f5] text-xs font-medium text-[#111111]">
        <div className="mx-auto flex h-9 max-w-[1440px] items-center justify-between px-6 sm:px-10">
          <span>CampusLib • College Library Management Platform</span>
          <span className="hidden text-[#707072] sm:inline">
            {user.email} {user.usnOrEmployeeId ? `• ${user.usnOrEmployeeId}` : ''}
          </span>
        </div>
      </div>

      {/* Primary Sticky Nav */}
      <header className="sticky top-0 z-20 bg-white shadow-[inset_0_-1px_0_#e5e5e5]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-6 sm:px-10">
          <div className="flex items-center gap-4">
            <span className="font-display text-2xl uppercase leading-none tracking-tight text-[#111111]">
              CAMPUSLIB
            </span>
            <span className="hidden h-4 w-px bg-[#cacacb] sm:inline-block" />
            <h1 className="hidden text-base font-medium text-[#111111] sm:block">{title}</h1>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 sm:flex">
              <span className="text-sm font-medium text-[#111111]">{user.fullName}</span>
              {user.roles.map((r) => (
                <Badge key={r} tone="blue">
                  {r}
                </Badge>
              ))}
            </div>
            <Button variant="secondary" onClick={onLogout} className="px-4 py-2 text-xs">
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-6 py-10 sm:px-10">{children}</main>
    </div>
  );
}

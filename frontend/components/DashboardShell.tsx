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
    <div className="min-h-screen bg-white text-[#171717]">
      <header className="sticky top-0 z-20 border-b border-[#ededed] bg-white">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3ecf8e]" />
            <span className="text-[16px] font-medium tracking-[-0.32px] text-[#171717]">
              campuslib
            </span>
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

      <main className="mx-auto max-w-[1280px] px-6 py-10">{children}</main>
    </div>
  );
}

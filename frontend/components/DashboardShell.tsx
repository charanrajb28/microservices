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
    <div className="min-h-screen bg-[#fafafa] text-black">
      <header className="sticky top-0 z-20 border-b border-[#eaeaea] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-7 w-7 items-center justify-center border border-black bg-black text-[10px] font-extrabold tracking-tight text-white">
              CL<span className="text-[#0070f3]">.</span>
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-[-0.025em] text-black">{title}</h1>
              <p className="text-[10px] font-medium tracking-[0.02em] text-neutral-500">
                College Library Management Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold tracking-[-0.015em] text-black">
                {user.fullName}
              </p>
              <div className="mt-0.5 flex justify-end gap-1">
                {user.roles.map((r) => (
                  <Badge key={r} tone="blue">
                    {r}
                  </Badge>
                ))}
              </div>
            </div>
            <Button variant="secondary" onClick={onLogout}>
              Logout
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">{children}</main>
    </div>
  );
}

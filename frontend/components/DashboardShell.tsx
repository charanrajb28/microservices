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
    <div className="min-h-screen bg-white text-black">
      <header className="sticky top-0 z-20 border-b border-black bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <div className="flex h-9 w-9 items-center justify-center border border-black bg-black text-xs font-extrabold tracking-widest text-white">
              CL
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight text-black">{title}</h1>
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-neutral-500">
                College Library Management Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-black">{user.fullName}</p>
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

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}

'use client';

import React from 'react';
import { BookOpen, LogOut, UserCircle } from 'lucide-react';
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
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900">{title}</h1>
              <p className="text-xs text-slate-500">College Library Management Platform</p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 sm:flex">
              <UserCircle className="h-5 w-5 text-slate-400" />
              <div className="text-right">
                <p className="text-sm font-medium text-slate-800">{user.fullName}</p>
                <div className="flex justify-end gap-1">
                  {user.roles.map((r) => (
                    <Badge key={r} tone="blue">
                      {r}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
            <Button variant="secondary" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}

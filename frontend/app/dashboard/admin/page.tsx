'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Button, StatCard } from '@/components/ui';

const ALLOWED = ['ADMIN'];

export default function AdminDashboard() {
  const { user, loading: authLoading, logout } = useAuth(ALLOWED);
  const [userStats, setUserStats] = useState({ totalUsers: 0, byRole: {} as Record<string, number> });
  const [bookStats, setBookStats] = useState({ totalBooks: 0, totalCopies: 0 });
  const [borrowStats, setBorrowStats] = useState<{
    activeBorrowings: number;
    departmentStats: Array<{ department: string; count: number }>;
    mostBorrowedBooks: Array<{ bookId: string; title: string; borrowCount: number }>;
    monthlyCirculation: Array<{ month: string; issuedCount: number; returnedCount: number }>;
  }>({
    activeBorrowings: 0,
    departmentStats: [],
    mostBorrowedBooks: [],
    monthlyCirculation: [],
  });
  const [fineReports, setFineReports] = useState({
    totalCollectedAmount: 0,
    totalPendingAmount: 0,
  });
  const [finePolicy, setFinePolicy] = useState({
    dailyRate: 5,
    graceDays: 0,
    maxFineCap: 500,
    currency: 'INR',
  });
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    password: '',
    role: 'STUDENT',
    usnOrEmployeeId: '',
    department: '',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [uRes, bRes, brRes, fRep, fPol] = await Promise.all([
        apiRequest<typeof userStats>('/api/users/stats'),
        apiRequest<typeof bookStats>('/api/books/stats'),
        apiRequest<typeof borrowStats>('/api/borrowing/stats'),
        apiRequest<typeof fineReports>('/api/fines/reports'),
        apiRequest<typeof finePolicy>('/api/fines/policies'),
      ]);
      setUserStats(uRes.data);
      setBookStats(bRes.data);
      setBorrowStats(brRes.data);
      setFineReports(fRep.data);
      setFinePolicy(fPol.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin analytics');
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) void loadData();
  }, [authLoading, user, loadData]);

  if (authLoading || !user) {
    return (
      <div className="p-10 text-center text-sm font-medium text-[#707072]">
        Loading dashboard...
      </div>
    );
  }

  const handleSaveFinePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/fines/policies', {
        method: 'PATCH',
        body: JSON.stringify({
          dailyRate: Number(finePolicy.dailyRate),
          graceDays: Number(finePolicy.graceDays),
          maxFineCap: Number(finePolicy.maxFineCap),
          currency: finePolicy.currency,
        }),
      });
      setMessage('Fine policy updated successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update fine policy');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/users/staff', {
        method: 'POST',
        body: JSON.stringify({
          fullName: staffForm.fullName,
          email: staffForm.email,
          password: staffForm.password,
          role: staffForm.role,
          usnOrEmployeeId: staffForm.usnOrEmployeeId || undefined,
          department: staffForm.department || undefined,
        }),
      });
      setMessage(`Created ${staffForm.role} account for ${staffForm.email}`);
      setStaffForm({
        fullName: '',
        email: '',
        password: '',
        role: 'STUDENT',
        usnOrEmployeeId: '',
        department: '',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create user account');
    }
  };

  return (
    <DashboardShell title="Library Administration & Analytics" user={user} onLogout={logout}>
      {message && (
        <div className="mb-6 border-l-2 border-[#007d48] bg-[#f5f5f5] px-4 py-3 text-sm font-medium text-[#007d48]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-6 border-l-2 border-[#d30005] bg-[#f5f5f5] px-4 py-3 text-sm font-medium text-[#d30005]">
          {error}
        </div>
      )}

      <div className="mb-8 border-b border-[#cacacb] pb-6">
        <p className="text-xs font-medium text-[#707072]">System Control</p>
        <h2 className="mt-1 font-display text-5xl uppercase leading-[0.9] text-[#111111]">
          ADMINISTRATION
        </h2>
        <div className="mt-6 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Registered Users" value={userStats.totalUsers} />
          <StatCard
            label="Books & Copies"
            value={`${bookStats.totalBooks} / ${bookStats.totalCopies}`}
          />
          <StatCard label="Active Borrowings" value={borrowStats.activeBorrowings} />
          <StatCard
            label="Fines Collected"
            value={`${finePolicy.currency} ${fineReports.totalCollectedAmount.toFixed(2)}`}
            subtext={`Pending: ${fineReports.totalPendingAmount.toFixed(2)}`}
          />
        </div>
      </div>

      {/* Analytics */}
      <div className="grid gap-8 lg:grid-cols-3">
        <section>
          <h2 className="text-2xl font-medium leading-[1.2] text-[#111111]">
            Department-Wise Borrowing
          </h2>
          <div className="mt-4 divide-y divide-[#cacacb] border-y border-[#cacacb]">
            {borrowStats.departmentStats.map((d) => (
              <div key={d.department} className="flex justify-between py-4 text-sm">
                <span className="font-medium text-[#707072]">{d.department}</span>
                <span className="font-medium text-[#111111] tabular-nums">{d.count}</span>
              </div>
            ))}
            {borrowStats.departmentStats.length === 0 && (
              <p className="py-5 text-sm text-[#707072]">No circulation data yet.</p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-medium leading-[1.2] text-[#111111]">
            Most Borrowed Books
          </h2>
          <div className="mt-4 divide-y divide-[#cacacb] border-y border-[#cacacb]">
            {borrowStats.mostBorrowedBooks.map((b) => (
              <div key={b.bookId} className="flex justify-between py-4 text-sm">
                <span className="truncate pr-2 font-medium text-[#707072]">{b.title}</span>
                <span className="font-medium text-[#111111] tabular-nums">{b.borrowCount}</span>
              </div>
            ))}
            {borrowStats.mostBorrowedBooks.length === 0 && (
              <p className="py-5 text-sm text-[#707072]">No circulation data yet.</p>
            )}
          </div>
        </section>

        <section>
          <h2 className="text-2xl font-medium leading-[1.2] text-[#111111]">
            Monthly Circulation
          </h2>
          <div className="mt-4 divide-y divide-[#cacacb] border-y border-[#cacacb]">
            {borrowStats.monthlyCirculation.map((m) => (
              <div key={m.month} className="flex justify-between py-4 text-sm">
                <span className="font-medium text-[#707072]">{m.month}</span>
                <span className="font-medium text-[#111111] tabular-nums">
                  {m.issuedCount} out / {m.returnedCount} in
                </span>
              </div>
            ))}
            {borrowStats.monthlyCirculation.length === 0 && (
              <p className="py-5 text-sm text-[#707072]">No monthly data yet.</p>
            )}
          </div>
        </section>
      </div>

      {/* Policy & User Management */}
      <div className="mt-12 grid gap-6 lg:grid-cols-2">
        <section className="rounded-none border border-[#e5e5e5] bg-white p-6">
          <h2 className="text-2xl font-medium leading-[1.2] text-[#111111]">
            Configurable Fine Rules
          </h2>
          <form onSubmit={handleSaveFinePolicy} className="mt-5 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#707072]">Daily Rate</label>
              <input
                type="number"
                step="0.5"
                value={finePolicy.dailyRate}
                onChange={(e) => setFinePolicy({ ...finePolicy, dailyRate: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#707072]">Grace Days</label>
              <input
                type="number"
                value={finePolicy.graceDays}
                onChange={(e) => setFinePolicy({ ...finePolicy, graceDays: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#707072]">Max Fine Cap</label>
              <input
                type="number"
                value={finePolicy.maxFineCap}
                onChange={(e) => setFinePolicy({ ...finePolicy, maxFineCap: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#707072]">Currency</label>
              <input
                value={finePolicy.currency}
                onChange={(e) => setFinePolicy({ ...finePolicy, currency: e.target.value })}
                className="mt-1.5 w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <div className="col-span-2 pt-2">
              <Button type="submit" className="w-full">
                Save Fine Policy
              </Button>
            </div>
          </form>
        </section>

        <section className="rounded-none border border-[#e5e5e5] bg-white p-6">
          <h2 className="text-2xl font-medium leading-[1.2] text-[#111111]">
            Create User Account
          </h2>
          <form onSubmit={handleCreateStaff} className="mt-5 space-y-3">
            <input
              required
              placeholder="Full Name"
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
              className="w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="email"
                placeholder="Email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                className="rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              >
                <option value="STUDENT">Student</option>
                <option value="FACULTY">Faculty</option>
                <option value="LIBRARIAN">Librarian</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="USN / Employee ID (optional)"
                value={staffForm.usnOrEmployeeId}
                onChange={(e) => setStaffForm({ ...staffForm, usnOrEmployeeId: e.target.value })}
                className="rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
              <input
                placeholder="Department (optional)"
                value={staffForm.department}
                onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                className="rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
              />
            </div>
            <input
              required
              type="password"
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              className="w-full rounded-[24px] bg-[#f5f5f5] px-4 py-2.5 text-sm text-[#111111] placeholder:text-[#707072] focus:bg-white focus:ring-1 focus:ring-[#111111]"
            />
            <Button type="submit" className="w-full">
              Create User Account
            </Button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}

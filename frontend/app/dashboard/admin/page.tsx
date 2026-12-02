'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Button, Card, StatCard } from '@/components/ui';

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
      <div className="p-8 text-center text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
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
        <div className="mb-5 border border-black border-l-4 bg-neutral-50 px-4 py-3 text-sm font-medium text-black">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-5 border border-black bg-black px-4 py-3 text-sm font-medium text-white">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

      {/* Analytics */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Department-Wise Borrowing
          </h2>
          <div className="mt-4 space-y-2.5">
            {borrowStats.departmentStats.map((d) => (
              <div key={d.department} className="flex justify-between text-sm">
                <span className="text-neutral-600">{d.department}</span>
                <span className="font-bold text-black tabular-nums">{d.count}</span>
              </div>
            ))}
            {borrowStats.departmentStats.length === 0 && (
              <p className="text-sm text-neutral-500">No circulation data yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Most Borrowed Books
          </h2>
          <div className="mt-4 space-y-2.5">
            {borrowStats.mostBorrowedBooks.map((b) => (
              <div key={b.bookId} className="flex justify-between text-sm">
                <span className="truncate pr-2 text-neutral-600">{b.title}</span>
                <span className="font-bold text-black tabular-nums">{b.borrowCount}</span>
              </div>
            ))}
            {borrowStats.mostBorrowedBooks.length === 0 && (
              <p className="text-sm text-neutral-500">No circulation data yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Monthly Circulation
          </h2>
          <div className="mt-4 space-y-2.5">
            {borrowStats.monthlyCirculation.map((m) => (
              <div key={m.month} className="flex justify-between text-sm">
                <span className="text-neutral-600">{m.month}</span>
                <span className="font-bold text-black tabular-nums">
                  {m.issuedCount} out / {m.returnedCount} in
                </span>
              </div>
            ))}
            {borrowStats.monthlyCirculation.length === 0 && (
              <p className="text-sm text-neutral-500">No monthly data yet.</p>
            )}
          </div>
        </Card>
      </div>

      {/* Policy & User Management */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Configurable Fine Rules
          </h2>
          <form onSubmit={handleSaveFinePolicy} className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-neutral-600">
                Daily Rate
              </label>
              <input
                type="number"
                step="0.5"
                value={finePolicy.dailyRate}
                onChange={(e) => setFinePolicy({ ...finePolicy, dailyRate: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black focus:border-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-neutral-600">
                Grace Days
              </label>
              <input
                type="number"
                value={finePolicy.graceDays}
                onChange={(e) => setFinePolicy({ ...finePolicy, graceDays: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black focus:border-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-neutral-600">
                Max Fine Cap
              </label>
              <input
                type="number"
                value={finePolicy.maxFineCap}
                onChange={(e) => setFinePolicy({ ...finePolicy, maxFineCap: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black focus:border-black"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-neutral-600">
                Currency
              </label>
              <input
                value={finePolicy.currency}
                onChange={(e) => setFinePolicy({ ...finePolicy, currency: e.target.value })}
                className="mt-1.5 w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black focus:border-black"
              />
            </div>
            <div className="col-span-2 pt-1">
              <Button type="submit" className="w-full">
                Save Fine Policy
              </Button>
            </div>
          </form>
        </Card>

        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Create User Account
          </h2>
          <form onSubmit={handleCreateStaff} className="mt-4 space-y-3">
            <input
              required
              placeholder="Full Name"
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
              className="w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="email"
                placeholder="Email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
              />
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                className="rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black focus:border-black"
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
                className="rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
              />
              <input
                placeholder="Department (optional)"
                value={staffForm.department}
                onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                className="rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
              />
            </div>
            <input
              required
              type="password"
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              className="w-full rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
            />
            <Button type="submit" className="w-full">
              Create User Account
            </Button>
          </form>
        </Card>
      </div>
    </DashboardShell>
  );
}

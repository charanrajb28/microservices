'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Button, Card, StatCard } from '@/components/ui';

const ALLOWED = ['ADMIN'];

const ADMIN_NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'analytics', label: 'Analytics' },
  { id: 'policies', label: 'Fine Rules' },
  { id: 'users', label: 'Create User' },
];

export default function AdminDashboard() {
  const { user, loading: authLoading, logout } = useAuth(ALLOWED);
  const [activeSection, setActiveSection] = useState('overview');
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
      <div className="p-10 text-center text-[13px] text-[#707070]">Loading dashboard...</div>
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
    <DashboardShell
      title="Library Administration & Analytics"
      user={user}
      onLogout={logout}
      navItems={ADMIN_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
    >
      {message && (
        <div className="mb-6 rounded-[8px] border border-[#3ecf8e] bg-[#fafafa] px-4 py-3 text-[14px] text-[#171717]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-6 rounded-[8px] border border-[#dfdfdf] bg-[#1c1c1c] px-4 py-3 text-[14px] text-white">
          {error}
        </div>
      )}

      {activeSection === 'overview' && (
      <div className="mb-8">
        <h2 className="text-[28px] font-medium leading-[1.2] tracking-[-0.42px] text-[#171717]">
          Administration Overview
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
      )}

      {/* Analytics */}
      {(activeSection === 'overview' || activeSection === 'analytics') && (
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Department-Wise Borrowing
          </h2>
          <div className="mt-3 divide-y divide-[#ededed]">
            {borrowStats.departmentStats.map((d) => (
              <div key={d.department} className="flex justify-between py-3 text-[14px]">
                <span className="text-[#707070]">{d.department}</span>
                <span className="font-mono font-medium text-[#171717] tabular-nums">
                  {d.count}
                </span>
              </div>
            ))}
            {borrowStats.departmentStats.length === 0 && (
              <p className="py-4 text-[14px] text-[#707070]">No circulation data yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Most Borrowed Books
          </h2>
          <div className="mt-3 divide-y divide-[#ededed]">
            {borrowStats.mostBorrowedBooks.map((b) => (
              <div key={b.bookId} className="flex justify-between py-3 text-[14px]">
                <span className="truncate pr-2 text-[#707070]">{b.title}</span>
                <span className="font-mono font-medium text-[#171717] tabular-nums">
                  {b.borrowCount}
                </span>
              </div>
            ))}
            {borrowStats.mostBorrowedBooks.length === 0 && (
              <p className="py-4 text-[14px] text-[#707070]">No circulation data yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Monthly Circulation
          </h2>
          <div className="mt-3 divide-y divide-[#ededed]">
            {borrowStats.monthlyCirculation.map((m) => (
              <div key={m.month} className="flex justify-between py-3 text-[14px]">
                <span className="text-[#707070]">{m.month}</span>
                <span className="font-mono font-medium text-[#171717] tabular-nums">
                  {m.issuedCount} out / {m.returnedCount} in
                </span>
              </div>
            ))}
            {borrowStats.monthlyCirculation.length === 0 && (
              <p className="py-4 text-[14px] text-[#707070]">No monthly data yet.</p>
            )}
          </div>
        </Card>
      </div>
      )}

      {/* Policy & User Management */}
      {(activeSection === 'overview' || activeSection === 'policies' || activeSection === 'users') && (
      <div className={`mt-6 grid gap-6 ${activeSection === 'overview' ? 'lg:grid-cols-2' : ''}`}>
        {(activeSection === 'overview' || activeSection === 'policies') && (
        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Configurable Fine Rules
          </h2>
          <form onSubmit={handleSaveFinePolicy} className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[13px] font-medium text-[#212121]">Daily Rate</label>
              <input
                type="number"
                step="0.5"
                value={finePolicy.dailyRate}
                onChange={(e) => setFinePolicy({ ...finePolicy, dailyRate: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#212121]">Grace Days</label>
              <input
                type="number"
                value={finePolicy.graceDays}
                onChange={(e) => setFinePolicy({ ...finePolicy, graceDays: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#212121]">Max Fine Cap</label>
              <input
                type="number"
                value={finePolicy.maxFineCap}
                onChange={(e) => setFinePolicy({ ...finePolicy, maxFineCap: Number(e.target.value) })}
                className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-[#212121]">Currency</label>
              <input
                value={finePolicy.currency}
                onChange={(e) => setFinePolicy({ ...finePolicy, currency: e.target.value })}
                className="mt-1.5 w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717]"
              />
            </div>
            <div className="col-span-2 pt-2">
              <Button type="submit" variant="secondary" className="w-full">
                Save Fine Policy
              </Button>
            </div>
          </form>
        </Card>
        )}

        {(activeSection === 'overview' || activeSection === 'users') && (
        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Create User Account
          </h2>
          <form onSubmit={handleCreateStaff} className="mt-4 space-y-3">
            <input
              required
              placeholder="Full Name"
              value={staffForm.fullName}
              onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
              className="w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="email"
                placeholder="Email"
                value={staffForm.email}
                onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                className="rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
              />
              <select
                value={staffForm.role}
                onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
                className="rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717]"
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
                className="rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 font-mono text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
              />
              <input
                placeholder="Department (optional)"
                value={staffForm.department}
                onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                className="rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
              />
            </div>
            <input
              required
              type="password"
              minLength={8}
              placeholder="Password (min 8 chars)"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              className="w-full rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
            />
            <Button type="submit" className="w-full">
              Create User Account
            </Button>
          </form>
        </Card>
        )}
      </div>
      )}
    </DashboardShell>
  );
}

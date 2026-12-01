'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CreditCard,
  History,
  Search,
  User,
} from 'lucide-react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Badge, Button, Card, StatCard } from '@/components/ui';

interface BookItem {
  id: string;
  title: string;
  isbn: string;
  categoryName: string | null;
  authors: Array<{ id: string; name: string }>;
  totalCopies: number;
  availableCopies: number;
}

interface BorrowingItem {
  id: string;
  bookTitle: string | null;
  accessionNumber: string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  renewalCount: number;
  status: string;
}

interface ReservationItem {
  id: string;
  bookTitle: string | null;
  queuePosition: number;
  status: string;
  expiresAt: string | null;
}

interface FineItem {
  id: string;
  bookTitle: string | null;
  overdueDays: number;
  amount: number;
  currency: string;
  status: string;
}

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export default function StudentDashboard() {
  const { user, loading: authLoading, logout } = useAuth();
  const [books, setBooks] = useState<BookItem[]>([]);
  const [borrowings, setBorrowings] = useState<BorrowingItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [fines, setFines] = useState<FineItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [booksRes, borrowRes, resvRes, finesRes, notifRes] = await Promise.all([
        apiRequest<BookItem[]>(`/api/books?q=${encodeURIComponent(query)}&limit=12`),
        apiRequest<BorrowingItem[]>('/api/borrowing/my?limit=20'),
        apiRequest<ReservationItem[]>('/api/reservations/my?limit=20'),
        apiRequest<FineItem[]>('/api/fines/my?limit=20'),
        apiRequest<NotificationItem[]>('/api/notifications/my?limit=10'),
      ]);
      setBooks(booksRes.data);
      setBorrowings(borrowRes.data);
      setReservations(resvRes.data);
      setFines(finesRes.data);
      setNotifications(notifRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard data');
    }
  }, [query]);

  useEffect(() => {
    if (!authLoading && user) {
      void loadData();
    }
  }, [authLoading, user, loadData]);

  if (authLoading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading dashboard...</div>;
  }

  const activeBorrowings = borrowings.filter((b) => b.status !== 'RETURNED');
  const pendingFines = fines.filter((f) => f.status === 'PENDING');
  const totalPendingAmount = pendingFines.reduce((sum, f) => sum + f.amount, 0);
  const activeReservations = reservations.filter(
    (r) => r.status === 'QUEUED' || r.status === 'READY'
  );

  const handleReserve = async (bookId: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      });
      setMessage('Book reserved! You have been added to the queue.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reserve book');
    }
  };

  const handleCancelReservation = async (id: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/reservations/${id}/cancel`, { method: 'POST' });
      setMessage('Reservation cancelled.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel reservation');
    }
  };

  const handleRenew = async (id: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/borrowing/${id}/renew`, { method: 'POST' });
      setMessage('Book renewed successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not renew book');
    }
  };

  const handlePayFine = async (id: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/fines/${id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ method: 'ONLINE', transactionRef: `TXN-${Date.now()}` }),
      });
      setMessage('Fine paid successfully.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment failed');
    }
  };

  const handleMarkRead = async (id: string) => {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await loadData();
    } catch {
      // ignore
    }
  };

  return (
    <DashboardShell title="Student & Faculty Portal" user={user} onLogout={logout}>
      {message && (
        <div className="mb-4 rounded-lg bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-lg bg-rose-50 px-4 py-2.5 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Currently Borrowed"
          value={activeBorrowings.length}
          icon={<BookOpen className="h-5 w-5" />}
        />
        <StatCard
          label="Active Reservations"
          value={activeReservations.length}
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Outstanding Fines"
          value={`INR ${totalPendingAmount.toFixed(2)}`}
          icon={<CreditCard className="h-5 w-5" />}
          subtext={`${pendingFines.length} pending`}
        />
        <StatCard
          label="Unread Alerts"
          value={notifications.filter((n) => !n.isRead).length}
          icon={<Bell className="h-5 w-5" />}
        />
      </div>

      {/* Catalog Search */}
      <Card className="mt-6 p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-base font-semibold text-slate-900">Search & Discover Books</h2>
          <div className="flex gap-2">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, author, ISBN..."
                className="w-64 rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
              />
            </div>
            <Button variant="secondary" onClick={loadData}>
              Search
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <div
              key={book.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{book.title}</h3>
                  <Badge tone={book.availableCopies > 0 ? 'green' : 'amber'}>
                    {book.availableCopies}/{book.totalCopies} avail
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {book.authors.map((a) => a.name).join(', ') || 'Unknown Author'} • ISBN {book.isbn}
                </p>
                {book.categoryName && (
                  <p className="mt-1 text-xs text-blue-600">{book.categoryName}</p>
                )}
              </div>
              <div className="mt-4">
                <Button
                  variant="secondary"
                  className="w-full"
                  onClick={() => handleReserve(book.id)}
                >
                  Reserve Book
                </Button>
              </div>
            </div>
          ))}
          {books.length === 0 && (
            <p className="col-span-full text-sm text-slate-500">No books found matching your query.</p>
          )}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Current Borrowings & History */}
        <Card className="p-6">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Borrowing & Due Dates</h2>
          </div>
          <div className="mt-4 space-y-3">
            {borrowings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {b.bookTitle || b.accessionNumber}
                  </p>
                  <p className="text-xs text-slate-500">
                    {b.accessionNumber} • Due {new Date(b.dueDate).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      b.status === 'RETURNED'
                        ? 'slate'
                        : b.status === 'OVERDUE'
                          ? 'red'
                          : 'blue'
                    }
                  >
                    {b.status}
                  </Badge>
                  {b.status === 'ACTIVE' && (
                    <Button variant="secondary" onClick={() => handleRenew(b.id)}>
                      Renew
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {borrowings.length === 0 && (
              <p className="text-sm text-slate-500">No borrowing records yet.</p>
            )}
          </div>
        </Card>

        {/* Reservations & Fines */}
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900">My Reservations</h2>
            <div className="mt-3 space-y-3">
              {reservations.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{r.bookTitle || 'Book'}</p>
                    <p className="text-xs text-slate-500">Queue #{r.queuePosition}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={r.status === 'READY' ? 'green' : 'amber'}>{r.status}</Badge>
                    {(r.status === 'QUEUED' || r.status === 'READY') && (
                      <Button variant="ghost" onClick={() => handleCancelReservation(r.id)}>
                        Cancel
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              {reservations.length === 0 && (
                <p className="text-sm text-slate-500">No reservations.</p>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="text-base font-semibold text-slate-900">Outstanding Fines</h2>
            <div className="mt-3 space-y-3">
              {fines.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {f.bookTitle || 'Overdue Fine'} ({f.overdueDays}d)
                    </p>
                    <p className="text-xs text-slate-500">
                      {f.currency} {f.amount.toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={f.status === 'PAID' ? 'green' : f.status === 'WAIVED' ? 'slate' : 'red'}>
                      {f.status}
                    </Badge>
                    {f.status === 'PENDING' && (
                      <Button onClick={() => handlePayFine(f.id)}>Pay</Button>
                    )}
                  </div>
                </div>
              ))}
              {fines.length === 0 && <p className="text-sm text-slate-500">No fines recorded.</p>}
            </div>
          </Card>
        </div>
      </div>

      {/* Notifications & Profile */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-base font-semibold text-slate-900">Notifications</h2>
          <div className="mt-3 space-y-2.5">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`rounded-lg border p-3 ${n.isRead ? 'border-slate-200 bg-white' : 'border-blue-200 bg-blue-50/50'}`}
              >
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-900">{n.title}</p>
                  {!n.isRead && (
                    <button
                      onClick={() => handleMarkRead(n.id)}
                      className="text-xs font-medium text-blue-600 hover:underline"
                    >
                      Mark read
                    </button>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-600">{n.message}</p>
              </div>
            ))}
            {notifications.length === 0 && (
              <p className="text-sm text-slate-500">No notifications yet.</p>
            )}
          </div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-blue-600" />
            <h2 className="text-base font-semibold text-slate-900">Member Profile</h2>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div>
              <dt className="text-xs text-slate-500">Full Name</dt>
              <dd className="font-medium text-slate-900">{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">College ID / USN</dt>
              <dd className="font-medium text-slate-900">{user.usnOrEmployeeId || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{user.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Department</dt>
              <dd className="font-medium text-slate-900">{user.department || '—'}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </DashboardShell>
  );
}

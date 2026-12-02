'use client';

import React, { useCallback, useEffect, useState } from 'react';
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

export default function StudentDashboard() {
  const { user, loading: authLoading, logout } = useAuth();
  const [books, setBooks] = useState<BookItem[]>([]);
  const [borrowings, setBorrowings] = useState<BorrowingItem[]>([]);
  const [reservations, setReservations] = useState<ReservationItem[]>([]);
  const [fines, setFines] = useState<FineItem[]>([]);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [booksRes, borrowRes, resvRes, finesRes] = await Promise.all([
        apiRequest<BookItem[]>(`/api/books?q=${encodeURIComponent(query)}&limit=12`),
        apiRequest<BorrowingItem[]>('/api/borrowing/my?limit=20'),
        apiRequest<ReservationItem[]>('/api/reservations/my?limit=20'),
        apiRequest<FineItem[]>('/api/fines/my?limit=20'),
      ]);
      setBooks(booksRes.data);
      setBorrowings(borrowRes.data);
      setReservations(resvRes.data);
      setFines(finesRes.data);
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
    return (
      <div className="p-8 text-center text-xs font-semibold uppercase tracking-[0.12em] text-neutral-500">
        Loading dashboard...
      </div>
    );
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

  return (
    <DashboardShell title="Student & Faculty Portal" user={user} onLogout={logout}>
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

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Currently Borrowed" value={activeBorrowings.length} />
        <StatCard label="Active Reservations" value={activeReservations.length} />
        <StatCard
          label="Outstanding Fines"
          value={`INR ${totalPendingAmount.toFixed(2)}`}
          subtext={`${pendingFines.length} pending`}
        />
      </div>

      {/* Catalog Search */}
      <Card className="mt-6 p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-black pb-4 sm:flex-row sm:items-center">
          <h2 className="text-sm font-bold uppercase tracking-[0.1em] text-black">
            Search &amp; Discover Books
          </h2>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, ISBN..."
              className="w-64 rounded-none border border-neutral-400 bg-white px-3 py-2 text-sm text-black placeholder:text-neutral-400 focus:border-black"
            />
            <Button variant="secondary" onClick={loadData}>
              Search
            </Button>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => (
            <div
              key={book.id}
              className="flex flex-col justify-between rounded-none border border-neutral-300 bg-white p-4 transition-colors hover:border-black"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold leading-snug tracking-tight text-black">
                    {book.title}
                  </h3>
                  <Badge tone={book.availableCopies > 0 ? 'green' : 'amber'}>
                    {book.availableCopies}/{book.totalCopies} avail
                  </Badge>
                </div>
                <p className="mt-1.5 text-xs text-neutral-600">
                  {book.authors.map((a) => a.name).join(', ') || 'Unknown Author'} • ISBN {book.isbn}
                </p>
                {book.categoryName && (
                  <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500">
                    {book.categoryName}
                  </p>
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
            <p className="col-span-full text-sm text-neutral-500">
              No books found matching your query.
            </p>
          )}
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* Current Borrowings & History */}
        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Borrowing &amp; Due Dates
          </h2>
          <div className="mt-4 space-y-3">
            {borrowings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-none border border-neutral-300 p-3.5"
              >
                <div>
                  <p className="text-sm font-semibold text-black">
                    {b.bookTitle || b.accessionNumber}
                  </p>
                  <p className="mt-0.5 text-xs text-neutral-500">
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
              <p className="text-sm text-neutral-500">No borrowing records yet.</p>
            )}
          </div>
        </Card>

        {/* Reservations & Fines */}
        <div className="space-y-6">
          <Card className="p-6">
            <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
              My Reservations
            </h2>
            <div className="mt-4 space-y-3">
              {reservations.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-none border border-neutral-300 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-black">{r.bookTitle || 'Book'}</p>
                    <p className="mt-0.5 text-xs text-neutral-500">Queue #{r.queuePosition}</p>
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
                <p className="text-sm text-neutral-500">No reservations.</p>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
              Outstanding Fines
            </h2>
            <div className="mt-4 space-y-3">
              {fines.map((f) => (
                <div
                  key={f.id}
                  className="flex items-center justify-between rounded-none border border-neutral-300 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-black">
                      {f.bookTitle || 'Overdue Fine'} ({f.overdueDays}d)
                    </p>
                    <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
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
              {fines.length === 0 && (
                <p className="text-sm text-neutral-500">No fines recorded.</p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Profile */}
      <div className="mt-6">
        <Card className="p-6">
          <h2 className="border-b border-black pb-3 text-sm font-bold uppercase tracking-[0.1em] text-black">
            Member Profile
          </h2>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                Full Name
              </dt>
              <dd className="mt-1 font-semibold text-black">{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                College ID / USN
              </dt>
              <dd className="mt-1 font-semibold text-black">{user.usnOrEmployeeId || '—'}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                Email
              </dt>
              <dd className="mt-1 font-semibold text-black">{user.email}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-[0.1em] text-neutral-500">
                Department
              </dt>
              <dd className="mt-1 font-semibold text-black">{user.department || '—'}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </DashboardShell>
  );
}

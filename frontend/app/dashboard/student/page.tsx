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

const STUDENT_NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'catalog', label: 'Book Catalog' },
  { id: 'borrowings', label: 'Borrowings' },
  { id: 'reservations', label: 'Reservations' },
  { id: 'fines', label: 'Fines' },
  { id: 'profile', label: 'Profile' },
];

export default function StudentDashboard() {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('overview');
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
      <div className="p-10 text-center text-[13px] text-[#707070]">Loading dashboard...</div>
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
    <DashboardShell
      title="Student & Faculty Portal"
      user={user}
      onLogout={logout}
      navItems={STUDENT_NAV}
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
            Member Overview
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <StatCard label="Currently Borrowed" value={activeBorrowings.length} />
            <StatCard label="Active Reservations" value={activeReservations.length} />
            <StatCard
              label="Outstanding Fines"
              value={`INR ${totalPendingAmount.toFixed(2)}`}
              subtext={`${pendingFines.length} pending`}
            />
          </div>
        </div>
      )}

      {/* Catalog Search */}
      {(activeSection === 'overview' || activeSection === 'catalog') && (
      <Card className="p-6">
        <div className="flex flex-col justify-between gap-3 border-b border-[#ededed] pb-4 sm:flex-row sm:items-center">
          <h2 className="text-[22px] font-medium leading-[1.2] text-[#171717]">
            Search &amp; Discover Books
          </h2>
          <div className="flex gap-2">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, author, ISBN..."
              className="w-64 rounded-[6px] border border-[#dfdfdf] bg-white px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#b2b2b2]"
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
              className="flex flex-col justify-between rounded-[8px] border border-[#dfdfdf] bg-white p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-[16px] font-medium leading-[1.4] text-[#171717]">
                    {book.title}
                  </h3>
                  <Badge tone={book.availableCopies > 0 ? 'green' : 'amber'}>
                    {book.availableCopies}/{book.totalCopies} avail
                  </Badge>
                </div>
                <p className="mt-1 text-[13px] text-[#707070]">
                  {book.authors.map((a) => a.name).join(', ') || 'Unknown Author'}
                </p>
                <p className="mt-1 font-mono text-[12px] text-[#9a9a9a]">ISBN {book.isbn}</p>
                {book.categoryName && (
                  <p className="mt-2 text-[12px] text-[#707070]">{book.categoryName}</p>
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
            <p className="col-span-full text-[14px] text-[#707070]">
              No books found matching your query.
            </p>
          )}
        </div>
      </Card>
      )}

      {(activeSection === 'overview' ||
        activeSection === 'borrowings' ||
        activeSection === 'reservations' ||
        activeSection === 'fines') && (
      <div className={`mt-6 grid gap-6 ${activeSection === 'overview' ? 'lg:grid-cols-2' : ''}`}>
        {(activeSection === 'overview' || activeSection === 'borrowings') && (
        <Card className="p-6">
          <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
            Borrowing &amp; Due Dates
          </h2>
          <div className="mt-3 divide-y divide-[#ededed]">
            {borrowings.map((b) => (
              <div key={b.id} className="flex items-center justify-between py-3.5">
                <div>
                  <p className="text-[15px] font-medium text-[#171717]">
                    {b.bookTitle || b.accessionNumber}
                  </p>
                  <p className="mt-0.5 font-mono text-[12px] text-[#707070]">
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
                          : 'green'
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
              <p className="py-4 text-[14px] text-[#707070]">No borrowing records yet.</p>
            )}
          </div>
        </Card>
        )}

        {(activeSection === 'overview' ||
          activeSection === 'reservations' ||
          activeSection === 'fines') && (
        <div className="space-y-6">
          {(activeSection === 'overview' || activeSection === 'reservations') && (
          <Card className="p-6">
            <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
              My Reservations
            </h2>
            <div className="mt-3 divide-y divide-[#ededed]">
              {reservations.map((r) => (
                <div key={r.id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-[15px] font-medium text-[#171717]">
                      {r.bookTitle || 'Book'}
                    </p>
                    <p className="mt-0.5 font-mono text-[12px] text-[#707070]">
                      Queue #{r.queuePosition}
                    </p>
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
                <p className="py-4 text-[14px] text-[#707070]">No reservations.</p>
              )}
            </div>
          </Card>
          )}

          {(activeSection === 'overview' || activeSection === 'fines') && (
          <Card className="p-6">
            <h2 className="border-b border-[#ededed] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
              Outstanding Fines
            </h2>
            <div className="mt-3 divide-y divide-[#ededed]">
              {fines.map((f) => (
                <div key={f.id} className="flex items-center justify-between py-3.5">
                  <div>
                    <p className="text-[15px] font-medium text-[#171717]">
                      {f.bookTitle || 'Overdue Fine'} ({f.overdueDays}d)
                    </p>
                    <p className="mt-0.5 font-mono text-[12px] text-[#707070] tabular-nums">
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
                <p className="py-4 text-[14px] text-[#707070]">No fines recorded.</p>
              )}
            </div>
          </Card>
          )}
        </div>
        )}
      </div>
      )}

      {/* Member Profile */}
      {(activeSection === 'overview' || activeSection === 'profile') && (
      <Card className="mt-6 bg-[#fafafa] p-6">
        <h2 className="border-b border-[#dfdfdf] pb-3 text-[18px] font-medium leading-[1.4] text-[#171717]">
          Member Profile
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <dt className="text-[12px] text-[#707070]">Full Name</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#171717]">{user.fullName}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#707070]">College ID / USN</dt>
            <dd className="mt-1 font-mono text-[14px] text-[#171717]">
              {user.usnOrEmployeeId || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#707070]">Email</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#171717]">{user.email}</dd>
          </div>
          <div>
            <dt className="text-[12px] text-[#707070]">Department</dt>
            <dd className="mt-1 text-[14px] font-medium text-[#171717]">
              {user.department || '—'}
            </dd>
          </div>
        </dl>
      </Card>
      )}
    </DashboardShell>
  );
}

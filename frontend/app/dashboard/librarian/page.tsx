'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Badge, Button, Card, StatCard } from '@/components/ui';

const ALLOWED = ['LIBRARIAN', 'ADMIN'];

export default function LibrarianDashboard() {
  const { user, loading: authLoading, logout } = useAuth(ALLOWED);
  const [bookStats, setBookStats] = useState({
    totalBooks: 0,
    totalCopies: 0,
    availableCopies: 0,
    borrowedCopies: 0,
  });
  const [borrowStats, setBorrowStats] = useState({
    overdueBorrowings: 0,
    issuedToday: 0,
    returnedToday: 0,
  });
  const [memberCount, setMemberCount] = useState(0);
  const [borrowings, setBorrowings] = useState<Array<Record<string, unknown>>>([]);
  const [reservations, setReservations] = useState<Array<Record<string, unknown>>>([]);
  const [fines, setFines] = useState<Array<Record<string, unknown>>>([]);

  const [issueForm, setIssueForm] = useState({ usn: '', accessionNumber: '' });
  const [returnAccession, setReturnAccession] = useState('');
  const [newBook, setNewBook] = useState({
    title: '',
    isbn: '',
    authorNames: '',
    categoryName: 'Computer Science',
    initialCopies: '2',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [bStats, brStats, usersRes, brList, resvList, finesList] = await Promise.all([
        apiRequest<typeof bookStats>('/api/books/stats'),
        apiRequest<typeof borrowStats>('/api/borrowing/stats'),
        apiRequest<Array<unknown>>('/api/users?limit=1'),
        apiRequest<Array<Record<string, unknown>>>('/api/borrowing?limit=15'),
        apiRequest<Array<Record<string, unknown>>>('/api/reservations?limit=15'),
        apiRequest<Array<Record<string, unknown>>>('/api/fines?limit=15'),
      ]);
      setBookStats(bStats.data);
      setBorrowStats(brStats.data);
      setMemberCount(Number(usersRes.meta?.total || 0));
      setBorrowings(brList.data);
      setReservations(resvList.data);
      setFines(finesList.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load librarian data');
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) void loadData();
  }, [authLoading, user, loadData]);

  if (authLoading || !user) {
    return (
      <div className="p-6 text-center text-[11px] font-semibold uppercase tracking-[0.08em] text-neutral-500">
        Loading dashboard...
      </div>
    );
  }

  const handleIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/borrowing/issue', {
        method: 'POST',
        body: JSON.stringify(issueForm),
      });
      setMessage(`Issued ${issueForm.accessionNumber} to ${issueForm.usn}`);
      setIssueForm({ usn: '', accessionNumber: '' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Issue failed');
    }
  };

  const handleReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ overdueDays: number }>('/api/borrowing/return', {
        method: 'POST',
        body: JSON.stringify({ accessionNumber: returnAccession }),
      });
      setMessage(
        `Returned ${returnAccession}${res.data.overdueDays > 0 ? ` (${res.data.overdueDays} overdue days)` : ''}`
      );
      setReturnAccession('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Return failed');
    }
  };

  const handleAddBook = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/books', {
        method: 'POST',
        body: JSON.stringify({
          title: newBook.title,
          isbn: newBook.isbn,
          authorNames: newBook.authorNames.split(',').map((s) => s.trim()).filter(Boolean),
          categoryName: newBook.categoryName,
          initialCopies: Number(newBook.initialCopies || 1),
        }),
      });
      setMessage(`Added "${newBook.title}" to catalog.`);
      setNewBook({
        title: '',
        isbn: '',
        authorNames: '',
        categoryName: 'Computer Science',
        initialCopies: '2',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Add book failed');
    }
  };

  const handleWaiveFine = async (id: string) => {
    try {
      await apiRequest(`/api/fines/${id}/waive`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Waived by librarian' }),
      });
      setMessage('Fine waived.');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Waive failed');
    }
  };

  return (
    <DashboardShell title="Librarian Operations" user={user} onLogout={logout}>
      {message && (
        <div className="mb-4 border border-[#0070f3] border-l-4 bg-white px-3 py-2 text-xs font-medium text-black">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-4 border border-black bg-black px-3 py-2 text-xs font-medium text-white">
          {error}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Total Books" value={bookStats.totalBooks} />
        <StatCard
          label="Physical Copies"
          value={bookStats.totalCopies}
          subtext={`${bookStats.availableCopies} available`}
        />
        <StatCard label="Borrowed" value={bookStats.borrowedCopies} />
        <StatCard label="Overdue" value={borrowStats.overdueBorrowings} />
        <StatCard
          label="Members"
          value={memberCount}
          subtext={`Today: ${borrowStats.issuedToday} out / ${borrowStats.returnedToday} in`}
        />
      </div>

      {/* Issue, Return & Add Book */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Issue Book
          </h2>
          <form onSubmit={handleIssue} className="mt-3 space-y-2.5">
            <input
              required
              placeholder="Student USN / Employee ID"
              value={issueForm.usn}
              onChange={(e) => setIssueForm({ ...issueForm, usn: e.target.value })}
              className="w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
            <input
              required
              placeholder="Accession Number (e.g. ACC-2026-001001)"
              value={issueForm.accessionNumber}
              onChange={(e) => setIssueForm({ ...issueForm, accessionNumber: e.target.value })}
              className="w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
            <Button type="submit" className="w-full">
              Issue Copy
            </Button>
          </form>
        </Card>

        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Return Book
          </h2>
          <form onSubmit={handleReturn} className="mt-3 space-y-2.5">
            <input
              required
              placeholder="Accession Number"
              value={returnAccession}
              onChange={(e) => setReturnAccession(e.target.value)}
              className="w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
            <Button type="submit" variant="secondary" className="w-full">
              Process Return
            </Button>
          </form>
        </Card>

        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Add Book
          </h2>
          <form onSubmit={handleAddBook} className="mt-3 space-y-2">
            <input
              required
              placeholder="Book Title"
              value={newBook.title}
              onChange={(e) => setNewBook({ ...newBook, title: e.target.value })}
              className="w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="ISBN"
                value={newBook.isbn}
                onChange={(e) => setNewBook({ ...newBook, isbn: e.target.value })}
                className="rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
              />
              <input
                type="number"
                min={1}
                placeholder="Copies"
                value={newBook.initialCopies}
                onChange={(e) => setNewBook({ ...newBook, initialCopies: e.target.value })}
                className="rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
              />
            </div>
            <input
              required
              placeholder="Authors (comma-separated)"
              value={newBook.authorNames}
              onChange={(e) => setNewBook({ ...newBook, authorNames: e.target.value })}
              className="w-full rounded-none border border-[#eaeaea] bg-white px-2.5 py-1.5 text-xs text-black placeholder:text-neutral-400 focus:border-[#0070f3]"
            />
            <Button type="submit" variant="accent" className="w-full">
              Add to Catalog
            </Button>
          </form>
        </Card>
      </div>

      {/* Borrowing, Reservations & Fines */}
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Recent Borrowings
          </h2>
          <div className="mt-3 space-y-2">
            {borrowings.map((b) => (
              <div key={String(b.id)} className="rounded-none border border-[#eaeaea] p-2.5 text-[11px]">
                <div className="flex items-center justify-between font-semibold tracking-[-0.01em] text-black">
                  <span>{String(b.bookTitle || b.accessionNumber)}</span>
                  <Badge tone={b.status === 'OVERDUE' ? 'red' : b.status === 'RETURNED' ? 'slate' : 'blue'}>
                    {String(b.status)}
                  </Badge>
                </div>
                <p className="mt-1 text-neutral-500">
                  {String(b.userName || b.userEmail)} • {String(b.accessionNumber)}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Reservations Queue
          </h2>
          <div className="mt-3 space-y-2">
            {reservations.map((r) => (
              <div key={String(r.id)} className="rounded-none border border-[#eaeaea] p-2.5 text-[11px]">
                <div className="flex items-center justify-between font-semibold tracking-[-0.01em] text-black">
                  <span>{String(r.bookTitle || 'Book')}</span>
                  <Badge tone={r.status === 'READY' ? 'green' : 'amber'}>{String(r.status)}</Badge>
                </div>
                <p className="mt-1 text-neutral-500">
                  Queue #{String(r.queuePosition)} • {String(r.userEmail || r.userId)}
                </p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h2 className="border-b border-[#eaeaea] pb-2.5 text-xs font-bold uppercase tracking-[0.06em] text-black">
            Fines Management
          </h2>
          <div className="mt-3 space-y-2">
            {fines.map((f) => (
              <div
                key={String(f.id)}
                className="flex items-center justify-between rounded-none border border-[#eaeaea] p-2.5 text-[11px]"
              >
                <div>
                  <p className="font-semibold text-black tabular-nums">
                    {String(f.currency)} {Number(f.amount).toFixed(2)} ({String(f.overdueDays)}d)
                  </p>
                  <p className="text-neutral-500">{String(f.userEmail || f.userId)}</p>
                </div>
                {f.status === 'PENDING' ? (
                  <Button variant="secondary" onClick={() => handleWaiveFine(String(f.id))}>
                    Waive
                  </Button>
                ) : (
                  <Badge tone="green">{String(f.status)}</Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </DashboardShell>
  );
}

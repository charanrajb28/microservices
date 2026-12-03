'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Badge, Button, Card, StatCard } from '@/components/ui';

const ALLOWED = ['ADMIN'];

const ADMIN_NAV = [
  { id: 'overview', label: 'Overview' },
  { id: 'create', label: 'Create Show' },
  { id: 'shows', label: 'Manage Shows' },
  { id: 'bookings', label: 'All Bookings' },
  { id: 'payments', label: 'Payments' },
];

export default function AdminPortalPage() {
  const { user, loading: authLoading, logout } = useAuth(ALLOWED);
  const [activeSection, setActiveSection] = useState('overview');
  const [eventStats, setEventStats] = useState({
    totalShows: 0,
    totalSeats: 0,
    bookedSeats: 0,
    lockedSeats: 0,
    availableSeats: 0,
  });
  const [bookingStats, setBookingStats] = useState({
    totalBookings: 0,
    confirmedBookings: 0,
    pendingBookings: 0,
    cancelledBookings: 0,
    totalRevenue: 0,
  });
  const [paymentStats, setPaymentStats] = useState({
    totalPayments: 0,
    succeededPayments: 0,
    failedPayments: 0,
    totalVolume: 0,
  });
  const [shows, setShows] = useState<Array<Record<string, unknown>>>([]);
  const [bookings, setBookings] = useState<Array<Record<string, unknown>>>([]);
  const [payments, setPayments] = useState<Array<Record<string, unknown>>>([]);

  const [showForm, setShowForm] = useState({
    title: '',
    description: '',
    category: 'CONCERT',
    venue: '',
    city: 'Bengaluru',
    showTime: '',
    price: '499',
    rows: '4',
    seatsPerRow: '8',
  });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [eStats, bStats, pStats, sList, bList, pList] = await Promise.all([
        apiRequest<typeof eventStats>('/api/events/stats'),
        apiRequest<typeof bookingStats>('/api/bookings/stats'),
        apiRequest<typeof paymentStats>('/api/payments/stats'),
        apiRequest<Array<Record<string, unknown>>>('/api/events'),
        apiRequest<Array<Record<string, unknown>>>('/api/bookings'),
        apiRequest<Array<Record<string, unknown>>>('/api/payments'),
      ]);
      setEventStats(eStats.data);
      setBookingStats(bStats.data);
      setPaymentStats(pStats.data);
      setShows(sList.data);
      setBookings(bList.data);
      setPayments(pList.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin console');
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadData();
    }
  }, [authLoading, user, loadData]);

  if (authLoading || !user) {
    return (
      <div className="p-10 text-center text-[16px] text-[#605d52]">Loading admin console...</div>
    );
  }

  const handleCreateShow = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      await apiRequest('/api/events', {
        method: 'POST',
        body: JSON.stringify({
          title: showForm.title,
          description: showForm.description || undefined,
          category: showForm.category,
          venue: showForm.venue,
          city: showForm.city,
          showTime: new Date(showForm.showTime).toISOString(),
          price: Number(showForm.price),
          rows: Number(showForm.rows),
          seatsPerRow: Number(showForm.seatsPerRow),
        }),
      });
      setMessage(`Created show "${showForm.title}" with ${Number(showForm.rows) * Number(showForm.seatsPerRow)} seats.`);
      setShowForm({
        title: '',
        description: '',
        category: 'CONCERT',
        venue: '',
        city: 'Bengaluru',
        showTime: '',
        price: '499',
        rows: '4',
        seatsPerRow: '8',
      });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create show');
    }
  };

  const handleStatusChange = async (showId: string, status: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/events/${showId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setMessage(`Updated show status to ${status}.`);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  return (
    <DashboardShell
      title="Admin Console"
      user={user}
      onLogout={logout}
      navItems={ADMIN_NAV}
      activeSection={activeSection}
      onSelectSection={setActiveSection}
    >
      {message && (
        <div className="mb-6 rounded-[12px] border border-[#201515] bg-[#f8f4f0] px-5 py-3.5 text-[15px] font-medium text-[#201515]">
          {message}
        </div>
      )}
      {error && (
        <div className="mb-6 rounded-[12px] bg-[#201515] px-5 py-3.5 text-[15px] font-medium text-[#fffefb]">
          {error}
        </div>
      )}

      {activeSection === 'overview' && (
        <section>
          <p className="text-[14px] font-medium uppercase tracking-[1px] text-[#605d52]">
            Platform Metrics
          </p>
          <h2 className="mt-1 text-[32px] font-medium leading-[36px] text-[#201515]">
            Operations Overview
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Total Shows" value={eventStats.totalShows} />
            <StatCard
              label="Booked Seats"
              value={`${eventStats.bookedSeats} / ${eventStats.totalSeats}`}
              subtext={`${eventStats.lockedSeats} locked right now`}
            />
            <StatCard
              label="Confirmed Bookings"
              value={bookingStats.confirmedBookings}
              subtext={`${bookingStats.cancelledBookings} cancelled`}
            />
            <StatCard
              label="Revenue"
              value={`INR ${bookingStats.totalRevenue.toFixed(0)}`}
              subtext={`${paymentStats.succeededPayments} paid • ${paymentStats.failedPayments} failed`}
              featured
            />
          </div>
        </section>
      )}

      {(activeSection === 'overview' || activeSection === 'create') && (
        <section className={activeSection === 'overview' ? 'mt-10' : ''}>
          <Card variant="cream" className="border border-[#c5c0b1] p-6">
            <h2 className="text-[24px] font-semibold tracking-[-0.6px] text-[#201515]">
              Create New Show &amp; Seat Map
            </h2>
            <form onSubmit={handleCreateShow} className="mt-5 grid gap-4 sm:grid-cols-2">
              <input
                required
                placeholder="Show Title"
                value={showForm.title}
                onChange={(e) => setShowForm({ ...showForm, title: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
              <select
                value={showForm.category}
                onChange={(e) => setShowForm({ ...showForm, category: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              >
                <option value="MOVIES">Movie</option>
                <option value="CONCERT">Concert</option>
                <option value="TECH">Tech Summit</option>
                <option value="COMEDY">Comedy</option>
                <option value="THEATER">Theater</option>
              </select>
              <input
                required
                placeholder="Venue"
                value={showForm.venue}
                onChange={(e) => setShowForm({ ...showForm, venue: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
              <input
                required
                placeholder="City"
                value={showForm.city}
                onChange={(e) => setShowForm({ ...showForm, city: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
              <input
                required
                type="datetime-local"
                value={showForm.showTime}
                onChange={(e) => setShowForm({ ...showForm, showTime: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              />
              <input
                required
                type="number"
                min={1}
                placeholder="Ticket Price (INR)"
                value={showForm.price}
                onChange={(e) => setShowForm({ ...showForm, price: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              />
              <input
                required
                type="number"
                min={1}
                max={12}
                placeholder="Rows (e.g. 4)"
                value={showForm.rows}
                onChange={(e) => setShowForm({ ...showForm, rows: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              />
              <input
                required
                type="number"
                min={2}
                max={20}
                placeholder="Seats per Row (e.g. 8)"
                value={showForm.seatsPerRow}
                onChange={(e) => setShowForm({ ...showForm, seatsPerRow: e.target.value })}
                className="rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515]"
              />
              <input
                placeholder="Description (optional)"
                value={showForm.description}
                onChange={(e) => setShowForm({ ...showForm, description: e.target.value })}
                className="sm:col-span-2 rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
              <div className="sm:col-span-2">
                <Button type="submit" className="w-full sm:w-auto">
                  Publish Show
                </Button>
              </div>
            </form>
          </Card>
        </section>
      )}

      {(activeSection === 'overview' || activeSection === 'shows') && (
        <section className={activeSection === 'overview' ? 'mt-10' : ''}>
          <h2 className="text-[24px] font-semibold tracking-[-0.6px] text-[#201515]">
            Manage Shows
          </h2>
          <div className="mt-4 space-y-3">
            {shows.map((s) => (
              <Card
                key={String(s.id)}
                variant="outline"
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-[18px] font-semibold text-[#201515]">{String(s.title)}</h3>
                    <Badge tone={s.status === 'ON_SALE' ? 'orange' : 'cream'}>
                      {String(s.status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-[14px] text-[#605d52]">
                    {String(s.venue)} • {String(s.availableSeats)}/{String(s.totalSeats)} seats
                    available • {String(s.currency)} {Number(s.price).toFixed(2)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="tertiary"
                    size="sm"
                    onClick={() => handleStatusChange(String(s.id), 'ON_SALE')}
                  >
                    On Sale
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleStatusChange(String(s.id), 'CANCELLED')}
                  >
                    Cancel Show
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      {(activeSection === 'overview' || activeSection === 'bookings') && (
        <section className={activeSection === 'overview' ? 'mt-10' : ''}>
          <h2 className="text-[24px] font-semibold tracking-[-0.6px] text-[#201515]">
            All Bookings
          </h2>
          <div className="mt-4 overflow-x-auto rounded-[12px] border border-[#201515] bg-[#fffefb]">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[#201515] bg-[#f8f4f0] text-[13px] uppercase tracking-[0.5px] text-[#605d52]">
                <tr>
                  <th className="px-4 py-3">Ticket</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Show</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c5c0b1]">
                {bookings.map((b) => (
                  <tr key={String(b.id)}>
                    <td className="px-4 py-3 font-mono text-[13px]">
                      {b.ticketCode ? String(b.ticketCode) : '—'}
                    </td>
                    <td className="px-4 py-3 text-[14px]">{String(b.userEmail)}</td>
                    <td className="px-4 py-3 text-[14px] font-medium">{String(b.showTitle)}</td>
                    <td className="px-4 py-3 text-[14px]">
                      {Array.isArray(b.seatLabels) ? b.seatLabels.join(', ') : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={b.status === 'CONFIRMED' ? 'orange' : 'dark'}>
                        {String(b.status)}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#605d52]">
                      No bookings yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(activeSection === 'overview' || activeSection === 'payments') && (
        <section className={activeSection === 'overview' ? 'mt-10' : ''}>
          <h2 className="text-[24px] font-semibold tracking-[-0.6px] text-[#201515]">
            Payment Ledger
          </h2>
          <div className="mt-4 overflow-x-auto rounded-[12px] border border-[#201515] bg-[#fffefb]">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[#201515] bg-[#f8f4f0] text-[13px] uppercase tracking-[0.5px] text-[#605d52]">
                <tr>
                  <th className="px-4 py-3">Ref</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c5c0b1]">
                {payments.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="px-4 py-3 font-mono text-[13px]">
                      {p.transactionRef ? String(p.transactionRef) : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px]">
                      {String(p.bookingId).slice(0, 8)}
                    </td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {String(p.currency)} {Number(p.amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.status === 'SUCCEEDED' ? 'orange' : 'dark'}>
                        {String(p.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-[13px] text-[#605d52]">
                      {p.failureReason ? String(p.failureReason) : 'Settled'}
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-[#605d52]">
                      No payments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </DashboardShell>
  );
}

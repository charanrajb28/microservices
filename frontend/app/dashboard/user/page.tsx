'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { DashboardShell } from '@/components/DashboardShell';
import { Badge, Button, Card, StatCard } from '@/components/ui';

interface ShowItem {
  id: string;
  title: string;
  description: string | null;
  category: string;
  venue: string;
  city: string;
  showTime: string;
  price: number;
  currency: string;
  status: string;
  totalSeats: number;
  availableSeats: number;
}

interface SeatItem {
  id: string;
  showId: string;
  rowLabel: string;
  seatNumber: number;
  seatCode: string;
  status: 'AVAILABLE' | 'LOCKED' | 'BOOKED';
  lockedBy: string | null;
  lockedUntil: string | null;
}

interface BookingItem {
  id: string;
  showId: string;
  showTitle: string;
  seatIds: string[];
  seatLabels: string[];
  totalAmount: number;
  currency: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED';
  ticketCode: string | null;
  qrPayload: string | null;
  failureReason: string | null;
  createdAt: string;
}

interface PaymentItem {
  id: string;
  bookingId: string;
  amount: number;
  currency: string;
  status: string;
  transactionRef: string | null;
  failureReason: string | null;
  createdAt: string;
}

const USER_NAV = [
  { id: 'shows', label: 'Browse Shows' },
  { id: 'seatmap', label: 'Seat Map & Checkout' },
  { id: 'tickets', label: 'My Tickets & QR' },
  { id: 'payments', label: 'Payment History' },
];

export default function UserPortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [activeSection, setActiveSection] = useState('shows');
  const [shows, setShows] = useState<ShowItem[]>([]);
  const [query, setQuery] = useState('');
  const [selectedShow, setSelectedShow] = useState<ShowItem | null>(null);
  const [seats, setSeats] = useState<SeatItem[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [simulateOutcome, setSimulateOutcome] = useState<'SUCCESS' | 'FAIL'>('SUCCESS');
  const [bookings, setBookings] = useState<BookingItem[]>([]);
  const [payments, setPayments] = useState<PaymentItem[]>([]);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const [showsRes, bookingsRes, paymentsRes] = await Promise.all([
        apiRequest<ShowItem[]>(`/api/events?q=${encodeURIComponent(query)}`),
        apiRequest<BookingItem[]>('/api/bookings/my'),
        apiRequest<PaymentItem[]>('/api/payments/my'),
      ]);
      setShows(showsRes.data);
      setBookings(bookingsRes.data);
      setPayments(paymentsRes.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load portal data');
    }
  }, [query]);

  const loadShowSeats = useCallback(async (showId: string) => {
    try {
      const res = await apiRequest<{ show: ShowItem; seats: SeatItem[] }>(`/api/events/${showId}`);
      setSelectedShow(res.data.show);
      setSeats(res.data.seats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load seat map');
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      void loadOverview();
    }
  }, [authLoading, user, loadOverview]);

  useEffect(() => {
    if (!authLoading && user && typeof window !== 'undefined') {
      const showIdParam = new URLSearchParams(window.location.search).get('showId');
      if (showIdParam) {
        void loadShowSeats(showIdParam);
        setActiveSection('seatmap');
      }
    }
  }, [authLoading, user, loadShowSeats]);

  const seatsByRow = useMemo(() => {
    const map = new Map<string, SeatItem[]>();
    for (const seat of seats) {
      const list = map.get(seat.rowLabel) || [];
      list.push(seat);
      map.set(seat.rowLabel, list);
    }
    return Array.from(map.entries());
  }, [seats]);

  const myLockedSeats = useMemo(
    () => seats.filter((s) => s.status === 'LOCKED' && s.lockedBy === user?.id),
    [seats, user?.id]
  );

  if (authLoading || !user) {
    return (
      <div className="p-10 text-center text-[16px] text-[#605d52]">Loading portal...</div>
    );
  }

  const handleSelectShow = async (show: ShowItem) => {
    setError('');
    setMessage('');
    setSelectedSeatIds([]);
    await loadShowSeats(show.id);
    setActiveSection('seatmap');
  };

  const toggleSeatSelection = (seat: SeatItem) => {
    if (seat.status === 'BOOKED') return;
    if (seat.status === 'LOCKED' && seat.lockedBy !== user.id) return;
    setSelectedSeatIds((prev) =>
      prev.includes(seat.id) ? prev.filter((id) => id !== seat.id) : [...prev, seat.id]
    );
  };

  const handleLockSeats = async () => {
    if (!selectedShow || selectedSeatIds.length === 0) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<{ ttlSeconds: number; seats: Array<{ seatCode: string }> }>(
        `/api/events/${selectedShow.id}/lock`,
        {
          method: 'POST',
          body: JSON.stringify({ seatIds: selectedSeatIds }),
        }
      );
      setMessage(
        `Locked ${res.data.seats.map((s) => s.seatCode).join(', ')} for ${res.data.ttlSeconds}s via Valkey.`
      );
      await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not lock seats');
    } finally {
      setBusy(false);
    }
  };

  const handleUnlockSeats = async () => {
    if (!selectedShow) return;
    const idsToUnlock =
      myLockedSeats.length > 0 ? myLockedSeats.map((s) => s.id) : selectedSeatIds;
    if (idsToUnlock.length === 0) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/events/${selectedShow.id}/unlock`, {
        method: 'POST',
        body: JSON.stringify({ seatIds: idsToUnlock }),
      });
      setSelectedSeatIds([]);
      setMessage('Seat locks released.');
      await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not release locks');
    } finally {
      setBusy(false);
    }
  };

  const handleCheckout = async () => {
    if (!selectedShow) return;
    const seatIds = myLockedSeats.length > 0 ? myLockedSeats.map((s) => s.id) : selectedSeatIds;
    if (seatIds.length === 0) {
      setError('Select and lock at least one seat first.');
      return;
    }

    setBusy(true);
    setMessage('');
    setError('');
    try {
      const res = await apiRequest<BookingItem>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          showId: selectedShow.id,
          seatIds,
          simulateOutcome,
        }),
      });
      setMessage(
        `Booking ${res.data.id.slice(0, 8)} created (PENDING). Processing payment via Kafka Saga...`
      );
      setSelectedSeatIds([]);

      // Poll briefly so user sees the Saga result (CONFIRMED or CANCELLED)
      for (let i = 0; i < 6; i++) {
        await new Promise((r) => setTimeout(r, 1000));
        const updated = await apiRequest<BookingItem>(`/api/bookings/${res.data.id}`);
        if (updated.data.status === 'CONFIRMED') {
          setMessage(`Booking CONFIRMED! Ticket ${updated.data.ticketCode} issued.`);
          break;
        }
        if (updated.data.status === 'CANCELLED') {
          setError(
            `Booking CANCELLED (${updated.data.failureReason || 'Payment failed'}). Seat locks released.`
          );
          break;
        }
      }

      await Promise.all([loadShowSeats(selectedShow.id), loadOverview()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed');
    } finally {
      setBusy(false);
    }
  };

  const handleCancelBooking = async (bookingId: string) => {
    setMessage('');
    setError('');
    try {
      await apiRequest(`/api/bookings/${bookingId}/cancel`, { method: 'POST' });
      setMessage('Booking cancelled and seats released.');
      await loadOverview();
      if (selectedShow) await loadShowSeats(selectedShow.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel booking');
    }
  };

  const confirmedCount = bookings.filter((b) => b.status === 'CONFIRMED').length;
  const totalSpent = payments
    .filter((p) => p.status === 'SUCCEEDED')
    .reduce((sum, p) => sum + p.amount, 0);

  return (
    <DashboardShell
      title="User Booking Portal"
      user={user}
      onLogout={logout}
      navItems={USER_NAV}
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

      {/* Top Stats */}
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Live Shows" value={shows.length} />
        <StatCard label="Confirmed Tickets" value={confirmedCount} featured />
        <StatCard label="Total Spent" value={`INR ${totalSpent.toFixed(0)}`} />
      </div>

      {/* Section: Browse Shows */}
      {activeSection === 'shows' && (
        <section>
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-[14px] font-medium uppercase tracking-[1px] text-[#605d52]">
                Now On Sale
              </p>
              <h2 className="mt-1 text-[32px] font-medium leading-[36px] text-[#201515]">
                Browse Live Shows
              </h2>
            </div>
            <div className="flex gap-2">
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, venue, city..."
                className="w-64 rounded-[6px] border border-[#201515] bg-[#fffefb] px-4 py-2.5 text-[16px] text-[#201515] placeholder:text-[#939084]"
              />
              <Button variant="secondary" size="sm" onClick={loadOverview}>
                Search
              </Button>
            </div>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {shows.map((show) => (
              <Card key={show.id} variant="cream" className="flex flex-col justify-between border border-[#c5c0b1]">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <Badge tone={show.status === 'ON_SALE' ? 'orange' : 'outline'}>
                      {show.category} • {show.status}
                    </Badge>
                    <span className="text-[14px] font-semibold text-[#201515]">
                      {show.availableSeats}/{show.totalSeats} seats left
                    </span>
                  </div>
                  <h3 className="mt-4 text-[24px] font-semibold leading-[30px] tracking-[-0.6px] text-[#201515]">
                    {show.title}
                  </h3>
                  {show.description && (
                    <p className="mt-2 text-[16px] leading-[24px] text-[#605d52]">
                      {show.description}
                    </p>
                  )}
                  <div className="mt-4 space-y-1 text-[14px] text-[#605d52]">
                    <p>
                      <strong className="text-[#201515]">Venue:</strong> {show.venue}, {show.city}
                    </p>
                    <p>
                      <strong className="text-[#201515]">Time:</strong>{' '}
                      {new Date(show.showTime).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-[#c5c0b1] pt-4">
                  <span className="text-[20px] font-bold tracking-[-0.5px] text-[#201515]">
                    {show.currency} {show.price.toFixed(2)}
                  </span>
                  <Button
                    disabled={show.status !== 'ON_SALE' || show.availableSeats === 0}
                    onClick={() => handleSelectShow(show)}
                  >
                    Select Seats
                  </Button>
                </div>
              </Card>
            ))}
            {shows.length === 0 && (
              <Card variant="cream" className="col-span-full text-center">
                <p className="text-[18px] text-[#605d52]">No shows found matching your search.</p>
              </Card>
            )}
          </div>
        </section>
      )}

      {/* Section: Seat Map & Checkout */}
      {activeSection === 'seatmap' && (
        <section>
          {!selectedShow ? (
            <Card variant="cream" className="text-center">
              <h2 className="text-[24px] font-semibold text-[#201515]">No show selected</h2>
              <p className="mt-2 text-[16px] text-[#605d52]">
                Choose a show from Browse Shows to open its live seat map.
              </p>
              <div className="mt-5">
                <Button onClick={() => setActiveSection('shows')}>Browse Shows</Button>
              </div>
            </Card>
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Seat Map Grid */}
              <Card variant="outline" className="lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#c5c0b1] pb-4">
                  <div>
                    <p className="text-[12px] font-medium uppercase tracking-[1px] text-[#939084]">
                      Interactive Seat Map
                    </p>
                    <h2 className="mt-1 text-[24px] font-semibold tracking-[-0.6px] text-[#201515]">
                      {selectedShow.title}
                    </h2>
                  </div>
                  <Button
                    variant="tertiary"
                    size="sm"
                    onClick={() => loadShowSeats(selectedShow.id)}
                  >
                    Refresh Map
                  </Button>
                </div>

                {/* Stage indicator */}
                <div className="mt-5 rounded-[6px] bg-[#201515] py-2 text-center text-[12px] font-medium uppercase tracking-[1px] text-[#fffefb]">
                  Stage / Screen
                </div>

                <div className="mt-6 space-y-3 overflow-x-auto">
                  {seatsByRow.map(([rowLabel, rowSeats]) => (
                    <div key={rowLabel} className="flex items-center gap-3">
                      <span className="w-6 text-[14px] font-bold text-[#605d52]">{rowLabel}</span>
                      <div className="flex flex-wrap gap-2">
                        {rowSeats.map((seat) => {
                          const isMineLocked =
                            seat.status === 'LOCKED' && seat.lockedBy === user.id;
                          const isOtherLocked =
                            seat.status === 'LOCKED' && seat.lockedBy !== user.id;
                          const isSelected = selectedSeatIds.includes(seat.id);

                          let btnStyle =
                            'bg-[#f8f4f0] text-[#201515] border border-[#c5c0b1] hover:border-[#201515]';
                          if (seat.status === 'BOOKED') {
                            btnStyle = 'bg-[#c5c0b1] text-[#605d52] border border-[#c5c0b1] cursor-not-allowed';
                          } else if (isOtherLocked) {
                            btnStyle = 'bg-[#201515] text-[#c5c0b1] border border-[#201515] cursor-not-allowed';
                          } else if (isMineLocked) {
                            btnStyle = 'bg-[#ff4f00] text-[#fffefb] border border-[#ff4f00]';
                          } else if (isSelected) {
                            btnStyle = 'bg-[#201515] text-[#fffefb] border border-[#201515]';
                          }

                          return (
                            <button
                              key={seat.id}
                              type="button"
                              disabled={seat.status === 'BOOKED' || isOtherLocked}
                              onClick={() => toggleSeatSelection(seat)}
                              className={`h-10 w-12 rounded-[6px] text-[13px] font-semibold transition-colors ${btnStyle}`}
                            >
                              {seat.seatCode}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Legend */}
                <div className="mt-6 flex flex-wrap gap-4 border-t border-[#c5c0b1] pt-4 text-[13px] text-[#605d52]">
                  <span>Available (Cream)</span>
                  <span>Selected (Coffee)</span>
                  <span className="font-semibold text-[#ff4f00]">Locked by You (Orange)</span>
                  <span>Locked by Others / Booked</span>
                </div>
              </Card>

              {/* Checkout & Saga Controls */}
              <Card variant="cream" className="border border-[#c5c0b1]">
                <h3 className="text-[20px] font-bold tracking-[-0.5px] text-[#201515]">
                  Checkout Summary
                </h3>
                <div className="mt-4 space-y-2 border-b border-[#c5c0b1] pb-4 text-[15px]">
                  <p>
                    <span className="text-[#605d52]">Selected:</span>{' '}
                    <strong className="text-[#201515]">{selectedSeatIds.length}</strong>
                  </p>
                  <p>
                    <span className="text-[#605d52]">Active Valkey Locks:</span>{' '}
                    <strong className="text-[#ff4f00]">
                      {myLockedSeats.map((s) => s.seatCode).join(', ') || 'None'}
                    </strong>
                  </p>
                  <p>
                    <span className="text-[#605d52]">Total:</span>{' '}
                    <strong className="text-[#201515]">
                      {selectedShow.currency}{' '}
                      {(
                        (myLockedSeats.length || selectedSeatIds.length) * selectedShow.price
                      ).toFixed(2)}
                    </strong>
                  </p>
                </div>

                <div className="mt-4 space-y-3">
                  <Button
                    variant="secondary"
                    className="w-full"
                    disabled={busy || selectedSeatIds.length === 0}
                    onClick={handleLockSeats}
                  >
                    1. Lock Seats (Valkey 5m TTL)
                  </Button>

                  <Button
                    variant="tertiary"
                    className="w-full"
                    disabled={busy || (myLockedSeats.length === 0 && selectedSeatIds.length === 0)}
                    onClick={handleUnlockSeats}
                  >
                    Release Seat Locks
                  </Button>

                  <div className="pt-2">
                    <label className="block text-[13px] font-semibold text-[#201515]">
                      Payment Saga Simulation
                    </label>
                    <select
                      value={simulateOutcome}
                      onChange={(e) => setSimulateOutcome(e.target.value as 'SUCCESS' | 'FAIL')}
                      className="mt-1.5 w-full rounded-[6px] border border-[#201515] bg-[#fffefb] px-3 py-2 text-[14px] text-[#201515]"
                    >
                      <option value="SUCCESS">Simulate Payment Success</option>
                      <option value="FAIL">Simulate Payment Failure (Saga Rollback)</option>
                    </select>
                  </div>

                  <Button
                    className="w-full"
                    disabled={busy || myLockedSeats.length === 0}
                    onClick={handleCheckout}
                  >
                    2. Confirm &amp; Pay
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </section>
      )}

      {/* Section: My Tickets & QR */}
      {activeSection === 'tickets' && (
        <section>
          <h2 className="text-[32px] font-medium leading-[36px] text-[#201515]">
            My Tickets &amp; QR Passes
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {bookings.map((b) => (
              <Card
                key={b.id}
                variant={b.status === 'CONFIRMED' ? 'dark' : 'cream'}
                className={b.status === 'CONFIRMED' ? '' : 'border border-[#c5c0b1]'}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone={b.status === 'CONFIRMED' ? 'orange' : 'outline'}>
                    {b.status}
                  </Badge>
                  <span
                    className={`text-[14px] font-semibold ${
                      b.status === 'CONFIRMED' ? 'text-[#f8f4f0]' : 'text-[#201515]'
                    }`}
                  >
                    {b.currency} {b.totalAmount.toFixed(2)}
                  </span>
                </div>
                <h3 className="mt-3 text-[22px] font-semibold">{b.showTitle}</h3>
                <p
                  className={`mt-1 text-[14px] ${
                    b.status === 'CONFIRMED' ? 'text-[#c5c0b1]' : 'text-[#605d52]'
                  }`}
                >
                  Seats: {b.seatLabels.join(', ')}
                </p>

                {b.ticketCode && (
                  <div className="mt-4 rounded-[8px] border border-[#605d52] bg-[#2f2a26] p-3.5">
                    <p className="text-[12px] uppercase tracking-[1px] text-[#c5c0b1]">
                      Ticket Code
                    </p>
                    <p className="mt-1 font-mono text-[18px] font-bold text-[#ff4f00]">
                      {b.ticketCode}
                    </p>
                    {b.qrPayload && (
                      <p className="mt-2 break-all font-mono text-[11px] text-[#c5c0b1]">
                        QR: {b.qrPayload}
                      </p>
                    )}
                  </div>
                )}

                {b.failureReason && (
                  <p className="mt-3 text-[13px] font-medium text-[#ff4f00]">
                    Reason: {b.failureReason}
                  </p>
                )}

                {b.status !== 'CANCELLED' && (
                  <div className="mt-5">
                    <Button
                      variant="tertiary"
                      size="sm"
                      onClick={() => handleCancelBooking(b.id)}
                    >
                      Cancel Booking
                    </Button>
                  </div>
                )}
              </Card>
            ))}
            {bookings.length === 0 && (
              <Card variant="cream" className="col-span-full text-center">
                <p className="text-[16px] text-[#605d52]">No bookings yet.</p>
              </Card>
            )}
          </div>
        </section>
      )}

      {/* Section: Payment History */}
      {activeSection === 'payments' && (
        <section>
          <h2 className="text-[32px] font-medium leading-[36px] text-[#201515]">
            Payment History
          </h2>
          <div className="mt-6 overflow-x-auto rounded-[12px] border border-[#201515] bg-[#fffefb]">
            <table className="w-full text-left text-[15px]">
              <thead className="border-b border-[#201515] bg-[#f8f4f0] text-[13px] uppercase tracking-[0.5px] text-[#605d52]">
                <tr>
                  <th className="px-4 py-3">Transaction Ref</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c5c0b1]">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-3 font-mono text-[13px]">
                      {p.transactionRef || '—'}
                    </td>
                    <td className="px-4 py-3 font-mono text-[13px]">{p.bookingId.slice(0, 8)}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums">
                      {p.currency} {p.amount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.status === 'SUCCEEDED' ? 'orange' : 'dark'}>
                        {p.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#605d52]">
                      No payments recorded yet.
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

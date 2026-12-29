import { useCallback, useEffect, useState } from 'react';
import { blockRoomDates, getAdminCalendar, unblockRoomDate } from '../../services/api';
import { BOOKING_STATUS_META, formatDDMMYYYY, formatINR } from '../../utils/adminHelpers';
import { CloseIcon } from '../Icons';

function bookingEndDate(booking) {
  return booking.check_out || booking.check_in || booking.date || '';
}

function bookingStartDate(booking) {
  return booking.check_in || booking.date || '';
}

function bookingCoversDate(booking, dateStr) {
  const start = bookingStartDate(booking);
  const end = bookingEndDate(booking);
  return start <= dateStr && dateStr < end;
}

export default function AdminCalendarTab({ onNotify, onReloadBookings }) {
  const initialMonth = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()).slice(0, 7);
  const [month, setMonth] = useState(initialMonth);
  const [data, setData] = useState({ rooms: [], bookings: [], blocks: [], today: '' });
  const [loading, setLoading] = useState(true);
  const [selectedCell, setSelectedCell] = useState(null);
  const [blockReason, setBlockReason] = useState('Maintenance / Reserved');
  const [actionBusy, setActionBusy] = useState(false);

  const loadCalendar = useCallback(async (targetMonth, showSpinner = true) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await getAdminCalendar(targetMonth);
      setData(res);
    } catch (err) {
      onNotify(err.message || 'Failed to load availability calendar.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCalendar(month, true);
    }, 0);
    return () => clearTimeout(timer);
  }, [month, loadCalendar]);

  const [yearNum, monthNum] = month.split('-').map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const daysList = Array.from({ length: daysInMonth }, (_, i) => {
    const dayStr = String(i + 1).padStart(2, '0');
    return `${month}-${dayStr}`;
  });

  const changeMonth = (delta) => {
    const d = new Date(Date.UTC(yearNum, monthNum - 1 + delta, 1));
    setMonth(d.toISOString().slice(0, 7));
  };

  const monthLabel = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(yearNum, monthNum - 1, 1)));

  const getCellInfo = (room, dateStr) => {
    const totalRooms = Math.max(1, Number(room.total_rooms) || 1);
    const empty = { booking: null, bookings: [], block: null, totalRooms, confirmedCount: 0, pendingCount: 0 };

    if (!room.is_active) {
      return { ...empty, state: 'blocked', label: 'Disabled' };
    }
    const block = data.blocks.find((bl) => bl.room_id === room.id && bl.block_date === dateStr);
    if (block) {
      return { ...empty, state: 'blocked', label: 'Blocked', block };
    }

    const roomBookings = data.bookings.filter(
      (b) =>
        String(b.room_name || '').toLowerCase() === room.name.toLowerCase() &&
        b.status !== 'cancelled' &&
        bookingCoversDate(b, dateStr)
    );
    const confirmed = roomBookings.filter((b) => ['confirmed', 'checked_in'].includes(b.status));
    const pending = roomBookings.filter((b) => b.status === 'pending');
    const counts = { totalRooms, confirmedCount: confirmed.length, pendingCount: pending.length };
    const allBookings = [...confirmed, ...pending];

    if (confirmed.length >= totalRooms) {
      const label = totalRooms === 1
        ? (confirmed[0].status === 'checked_in' ? 'Checked In' : 'Confirmed')
        : `Full (${confirmed.length}/${totalRooms} rooms)`;
      return { ...empty, ...counts, state: 'occupied', label, booking: confirmed[0], bookings: allBookings };
    }
    if (confirmed.length > 0) {
      const pendingText = pending.length ? ` · ${pending.length} pending` : '';
      return {
        ...empty,
        ...counts,
        state: 'partial',
        label: `${confirmed.length} of ${totalRooms} rooms booked${pendingText}`,
        booking: confirmed[0],
        bookings: allBookings
      };
    }
    if (pending.length > 0) {
      return {
        ...empty,
        ...counts,
        state: 'pending',
        label: `Pending (${pending.length})`,
        booking: pending[0],
        bookings: pending
      };
    }
    return { ...empty, state: 'available', label: 'Available' };
  };

  const handleBlock = async () => {
    if (!selectedCell) return;
    setActionBusy(true);
    try {
      await blockRoomDates({
        roomId: selectedCell.room.id,
        date: selectedCell.date,
        reason: blockReason
      });
      onNotify(`Blocked ${selectedCell.room.name} on ${formatDDMMYYYY(selectedCell.date)}.`, 'success');
      setSelectedCell(null);
      await loadCalendar(month);
      if (onReloadBookings) await onReloadBookings();
    } catch (err) {
      onNotify(err.message || 'Could not block date.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleUnblock = async () => {
    if (!selectedCell) return;
    setActionBusy(true);
    try {
      await unblockRoomDate(selectedCell.room.id, selectedCell.date);
      onNotify(`Unblocked ${selectedCell.room.name} on ${formatDDMMYYYY(selectedCell.date)}.`, 'success');
      setSelectedCell(null);
      await loadCalendar(month);
    } catch (err) {
      onNotify(err.message || 'Could not unblock date.', 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const cellDisplay = (info) => {
    if (info.block) return 'X';
    if (info.totalRooms > 1 && info.confirmedCount > 0) return `${info.confirmedCount}/${info.totalRooms}`;
    if (info.booking) return info.booking.name.slice(0, 2).toUpperCase();
    if (info.pendingCount > 0) return 'P';
    return '';
  };

  return (
    <div className="admin-section">
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Monthly Room Availability Calendar</h2>
            <p>Tap any date cell to view booking details or block/unblock a room category.</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" onClick={() => changeMonth(-1)} className="admin-btn-secondary">&larr; Prev</button>
            <strong style={{ minWidth: '140px', textAlign: 'center', color: 'var(--forest)' }}>{monthLabel}</strong>
            <button type="button" onClick={() => changeMonth(1)} className="admin-btn-secondary">Next &rarr;</button>
          </div>
        </div>

        <div className="admin-calendar-legend">
          <span><i className="cal-dot available" /> Available</span>
          <span><i className="cal-dot pending" /> Pending Booking</span>
          <span><i className="cal-dot partial" /> Partially Booked</span>
          <span><i className="cal-dot occupied" /> Fully Booked</span>
          <span><i className="cal-dot blocked" /> Blocked / Unavailable</span>
        </div>

        {loading ? (
          <p style={{ padding: '20px', color: 'var(--muted)' }}>Loading calendar...</p>
        ) : (
          <div className="admin-calendar-scroll">
            <table className="admin-cal-table">
              <thead>
                <tr>
                  <th className="sticky-col">Room / Cottage</th>
                  {daysList.map((dateStr, idx) => {
                    const isToday = dateStr === data.today;
                    return (
                      <th key={dateStr} style={isToday ? { background: 'var(--gold)', color: 'var(--forest-dark)' } : undefined}>
                        {idx + 1}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {data.rooms.map((room) => {
                  const totalRooms = Math.max(1, Number(room.total_rooms) || 1);
                  return (
                    <tr key={room.id}>
                      <td className="sticky-col">
                        <strong>{room.name}</strong>
                        {totalRooms > 1 && (
                          <div style={{ fontSize: '0.68rem', color: 'var(--forest)' }}>{totalRooms} rooms / units</div>
                        )}
                        {!room.is_active && <div style={{ fontSize: '0.68rem', color: '#b71c1c' }}>Disabled</div>}
                      </td>
                      {daysList.map((dateStr) => {
                        const info = getCellInfo(room, dateStr);
                        return (
                          <td key={dateStr} style={{ padding: '2px' }}>
                            <button
                              type="button"
                              onClick={() => setSelectedCell({ room, date: dateStr, ...info })}
                              title={`${room.name} · ${formatDDMMYYYY(dateStr)} · ${info.label}${info.bookings.length ? ` (${info.bookings.map((b) => b.name).join(', ')})` : ''}`}
                              className={`cal-cell ${info.state}`}
                            >
                              {cellDisplay(info)}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedCell && (
        <div className="admin-modal-backdrop" onClick={() => setSelectedCell(null)}>
          <div className="admin-modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-head">
              <div>
                <h2 style={{ margin: 0 }}>{selectedCell.room.name}</h2>
                <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
                  {formatDDMMYYYY(selectedCell.date)} · Status: <strong>{selectedCell.label}</strong>
                </span>
              </div>
              <button type="button" onClick={() => setSelectedCell(null)} aria-label="Close"><CloseIcon size={18} /></button>
            </div>

            {selectedCell.bookings && selectedCell.bookings.length > 0 ? (
              <div style={{ display: 'grid', gap: '10px' }}>
                {selectedCell.bookings.map((booking) => (
                  <div key={booking.id} style={{ background: 'var(--cream)', border: '1px solid var(--border)', borderRadius: '12px', padding: '14px', fontSize: '0.88rem', lineHeight: 1.6 }}>
                    <div><strong>Ref:</strong> {booking.booking_reference || `ANR-S${booking.id}`}</div>
                    <div><strong>Guest:</strong> {booking.name} ({booking.phone})</div>
                    <div><strong>Dates:</strong> {formatDDMMYYYY(booking.check_in || booking.date)} &rarr; {formatDDMMYYYY(booking.check_out)}</div>
                    <div><strong>Guests:</strong> {booking.guests} · <strong>Total:</strong> {formatINR(booking.quoted_amount)}</div>
                    <div><strong>Status:</strong> {(BOOKING_STATUS_META[booking.status] || BOOKING_STATUS_META.pending).label}</div>
                    {booking.admin_notes && <div><strong>Note:</strong> {booking.admin_notes}</div>}
                  </div>
                ))}
              </div>
            ) : selectedCell.block ? (
              <div>
                <p style={{ fontSize: '0.9rem', color: 'var(--muted)', marginBottom: '16px' }}>
                  This date is blocked for all rooms in this category: <strong>{selectedCell.block.reason}</strong>
                </p>
                <div className="admin-modal-actions">
                  <button type="button" onClick={() => setSelectedCell(null)} className="admin-btn-secondary">Close</button>
                  <button type="button" onClick={handleUnblock} disabled={actionBusy} className="admin-btn-primary">
                    {actionBusy ? 'Unblocking...' : 'Unblock Rooms for This Date'}
                  </button>
                </div>
              </div>
            ) : !selectedCell.room.is_active ? (
              <p style={{ fontSize: '0.9rem', color: '#b71c1c' }}>
                This room is disabled in Rooms &amp; Pricing. Enable it there first to allow bookings.
              </p>
            ) : (
              <div>
                <p style={{ fontSize: '0.88rem', color: 'var(--muted)', marginBottom: '12px' }}>
                  This room category is available on {formatDDMMYYYY(selectedCell.date)}. Blocking this date will close all {selectedCell.totalRooms || 1} room(s) in this category for maintenance or an offline hold.
                </p>
                <div className="admin-field" style={{ marginBottom: '14px' }}>
                  <label>Reason for blocking</label>
                  <input type="text" value={blockReason} onChange={(e) => setBlockReason(e.target.value)} />
                </div>
                <div className="admin-modal-actions">
                  <button type="button" onClick={() => setSelectedCell(null)} className="admin-btn-secondary">Cancel</button>
                  <button type="button" onClick={handleBlock} disabled={actionBusy} className="admin-btn-danger">
                    {actionBusy ? 'Blocking...' : 'Block This Date'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

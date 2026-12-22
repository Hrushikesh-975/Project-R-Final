import { useMemo, useState } from 'react';
import {
  createAdminStayBooking,
  updateStayBookingStatus,
  updateStayBookingDetails,
  deleteStayBooking,
  updateEventBookingStatus,
  updateEventBookingDetails,
  deleteEventBooking
} from '../../services/api';
import {
  BOOKING_STATUS_META,
  PAYMENT_STATUS_META,
  buildWhatsAppLink,
  formatDDMMYYYY,
  formatINR,
  getTodayIST,
  getTomorrowIST
} from '../../utils/adminHelpers';
import { CloseIcon, PhoneIcon } from '../Icons';

function StatusPill({ status }) {
  const meta = BOOKING_STATUS_META[status] || BOOKING_STATUS_META.pending;
  return (
    <span style={{ background: meta.bg, color: meta.color, border: `1px solid ${meta.border}`, padding: '3px 10px', borderRadius: '50px', fontSize: '0.73rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
      {meta.label}
    </span>
  );
}

function PaymentPill({ booking }) {
  const total = Number(booking.quoted_amount) || 0;
  const adv = Number(booking.advance_paid) || 0;
  const balance = Math.max(0, total - adv);
  const meta = PAYMENT_STATUS_META[booking.payment_status] || PAYMENT_STATUS_META.unpaid;

  return (
    <div style={{ fontSize: '0.78rem', lineHeight: 1.45 }}>
      <div>Total: <strong>{formatINR(total)}</strong></div>
      <div>Paid: {formatINR(adv)} · Bal: <strong style={{ color: balance > 0 ? '#b71c1c' : '#1b5e20' }}>{formatINR(balance)}</strong></div>
      <span style={{ display: 'inline-block', marginTop: '2px', background: meta.bg, color: meta.color, padding: '2px 8px', borderRadius: '50px', fontSize: '0.68rem', fontWeight: 700 }}>
        {meta.label}
      </span>
    </div>
  );
}

export default function AdminBookingsTab({
  bookings,
  eventBookings,
  rooms,
  settings,
  onReload,
  onNotify,
  initialShowNew = false,
  onNewHandled
}) {
  const todayStr = getTodayIST();
  const [viewMode, setViewMode] = useState('stay'); // 'stay' | 'event'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState(null); // { item, type }
  const [showCreate, setShowCreate] = useState(initialShowNew);

  if (initialShowNew && !showCreate) {
    setShowCreate(true);
    if (onNewHandled) onNewHandled();
  }

  const filteredStay = useMemo(() => {
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [b.booking_reference, b.name, b.phone, b.room_name, b.message, b.admin_notes]
          .filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, statusFilter, search]);

  const filteredEvent = useMemo(() => {
    return eventBookings.filter((b) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = [b.booking_reference, b.name, b.phone, b.event_type, b.message]
          .filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [eventBookings, search]);

  const handleQuickStatus = async (type, id, nextStatus) => {
    if (nextStatus === 'cancelled') {
      if (!window.confirm('Are you sure you want to cancel/reject this booking?')) return;
    }
    try {
      if (type === 'stay') await updateStayBookingStatus(id, nextStatus);
      else await updateEventBookingStatus(id, nextStatus);
      onNotify(`Booking marked as ${BOOKING_STATUS_META[nextStatus]?.label || nextStatus}.`, 'success');
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Failed to update booking status.', 'error');
    }
  };

  const handleDelete = async (type, item) => {
    const ref = item.booking_reference || `#${item.id}`;
    if (!window.confirm(`Permanently delete booking ${ref} for ${item.name}? This cannot be undone.`)) return;
    try {
      if (type === 'stay') await deleteStayBooking(item.id);
      else await deleteEventBooking(item.id);
      onNotify(`Deleted booking ${ref}.`, 'success');
      setEditing(null);
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Failed to delete booking.', 'error');
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-toolbar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setViewMode('stay')}
            className={`admin-pill-btn ${viewMode === 'stay' ? 'active' : ''}`}
          >
            Room Bookings ({bookings.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('event')}
            className={`admin-pill-btn ${viewMode === 'event' ? 'active' : ''}`}
          >
            Event Requests ({eventBookings.length})
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', flex: '1 1 280px', justifyContent: 'flex-end' }}>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search guest, phone, ref, room..."
            className="admin-input"
            style={{ maxWidth: '240px' }}
          />
          {viewMode === 'stay' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="admin-input"
              style={{ width: 'auto' }}
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="checked_in">Checked In</option>
              <option value="checked_out">Checked Out</option>
              <option value="cancelled">Cancelled</option>
            </select>
          )}
          <button type="button" onClick={() => setShowCreate(true)} className="admin-btn-primary">
            + New Booking
          </button>
        </div>
      </div>

      {viewMode === 'stay' ? (
        <div className="admin-card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ref &amp; Source</th>
                  <th>Guest &amp; Notes</th>
                  <th>Room &amp; Dates</th>
                  <th>Billing (INR)</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredStay.length === 0 ? (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '28px', color: 'var(--muted)' }}>No bookings match your filters.</td></tr>
                ) : filteredStay.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <strong style={{ color: 'var(--forest)' }}>{b.booking_reference || `ANR-S${b.id}`}</strong>
                      <div style={{ fontSize: '0.72rem', color: 'var(--muted)', textTransform: 'capitalize' }}>
                        {b.source || 'website'} · {formatDDMMYYYY(b.created_at)}
                      </div>
                    </td>
                    <td>
                      <strong>{b.name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{b.phone}</div>
                      {b.message && <div style={{ fontSize: '0.76rem', color: 'var(--muted)', marginTop: '3px' }}>Request: {b.message}</div>}
                      {b.admin_notes && <div style={{ fontSize: '0.76rem', color: 'var(--forest)', fontWeight: 600, marginTop: '2px' }}>Note: {b.admin_notes}</div>}
                    </td>
                    <td>
                      <strong>{b.room_name}</strong> ({b.guests} guests)
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>
                        In: {formatDDMMYYYY(b.check_in || b.date)}<br />
                        Out: {formatDDMMYYYY(b.check_out)}
                      </div>
                    </td>
                    <td><PaymentPill booking={b} /></td>
                    <td><StatusPill status={b.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                        {b.status === 'pending' && (
                          <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'confirmed')} className="admin-chip-btn green">Confirm</button>
                        )}
                        {b.status === 'confirmed' && (
                          <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'checked_in')} className="admin-chip-btn blue">Check In</button>
                        )}
                        {b.status === 'checked_in' && (
                          <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'checked_out')} className="admin-chip-btn purple">Check Out</button>
                        )}
                        <button type="button" onClick={() => setEditing({ item: b, type: 'stay' })} className="admin-chip-btn">Edit</button>
                        {b.phone && (
                          <a href={buildWhatsAppLink(b, 'stay', b.status === 'confirmed' ? 'confirm' : 'followup', settings)} target="_blank" rel="noopener noreferrer" className="admin-chip-btn whatsapp">
                            WhatsApp
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="admin-mobile-cards">
            {filteredStay.length === 0 ? (
              <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px 0' }}>No bookings match your filters.</p>
            ) : filteredStay.map((b) => (
              <div key={b.id} className="admin-mobile-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <strong style={{ color: 'var(--forest)', fontSize: '0.84rem' }}>{b.booking_reference || `ANR-S${b.id}`}</strong>
                  <StatusPill status={b.status} />
                </div>
                <h3 style={{ margin: '6px 0 2px', fontSize: '1.05rem' }}>{b.name}</h3>
                <div style={{ fontSize: '0.82rem', color: 'var(--muted)', lineHeight: 1.5 }}>
                  <div>{b.room_name} · {b.guests} guests</div>
                  <div>{formatDDMMYYYY(b.check_in || b.date)} &rarr; {formatDDMMYYYY(b.check_out)}</div>
                  <div style={{ marginTop: '4px' }}><PaymentPill booking={b} /></div>
                  {b.admin_notes && <div style={{ color: 'var(--forest)', fontWeight: 600, marginTop: '4px' }}>Note: {b.admin_notes}</div>}
                </div>
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '10px' }}>
                  {b.status === 'pending' && (
                    <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'confirmed')} className="admin-chip-btn green">Confirm</button>
                  )}
                  {b.status === 'confirmed' && (
                    <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'checked_in')} className="admin-chip-btn blue">Check In</button>
                  )}
                  {b.status === 'checked_in' && (
                    <button type="button" onClick={() => handleQuickStatus('stay', b.id, 'checked_out')} className="admin-chip-btn purple">Check Out</button>
                  )}
                  <button type="button" onClick={() => setEditing({ item: b, type: 'stay' })} className="admin-chip-btn">Edit</button>
                  {b.phone && (
                    <>
                      <a href={`tel:+${b.phone.replace(/\D/g, '')}`} className="admin-chip-btn"><PhoneIcon size={12} /> Call</a>
                      <a href={buildWhatsAppLink(b, 'stay', b.status === 'confirmed' ? 'confirm' : 'followup', settings)} target="_blank" rel="noopener noreferrer" className="admin-chip-btn whatsapp">WhatsApp</a>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="admin-card">
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ref</th>
                  <th>Customer</th>
                  <th>Event &amp; Date</th>
                  <th>Preferences</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvent.length === 0 ? (
                  <tr><td colSpan="6" style={{ textAlign: 'center', padding: '28px', color: 'var(--muted)' }}>No event requests found.</td></tr>
                ) : filteredEvent.map((ev) => (
                  <tr key={ev.id}>
                    <td><strong>{ev.booking_reference || `ANR-E${ev.id}`}</strong></td>
                    <td>
                      <strong>{ev.name}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{ev.phone}</div>
                      {ev.message && <div style={{ fontSize: '0.76rem', color: 'var(--muted)' }}>{ev.message}</div>}
                    </td>
                    <td>
                      <strong>{ev.event_type}</strong>
                      <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDDMMYYYY(ev.event_date)} · {ev.expected_guests || '-'} guests</div>
                    </td>
                    <td style={{ fontSize: '0.76rem' }}>
                      Stay: {ev.accommodation_req} · Food: {ev.food_req} · Decor: {ev.decoration_req}
                    </td>
                    <td style={{ textTransform: 'capitalize', fontWeight: 700 }}>{ev.status}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <button type="button" onClick={() => setEditing({ item: ev, type: 'event' })} className="admin-chip-btn">Manage</button>
                        {ev.phone && (
                          <a href={buildWhatsAppLink(ev, 'event', ev.status === 'confirmed' ? 'confirm' : 'followup', settings)} target="_blank" rel="noopener noreferrer" className="admin-chip-btn whatsapp">WhatsApp</a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="admin-mobile-cards">
            {filteredEvent.map((ev) => (
              <div key={ev.id} className="admin-mobile-card">
                <strong>{ev.booking_reference || `ANR-E${ev.id}`} · {ev.event_type}</strong>
                <div style={{ fontSize: '0.85rem', marginTop: '4px' }}>{ev.name} ({ev.phone})</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>{formatDDMMYYYY(ev.event_date)} · {ev.expected_guests || '-'} guests</div>
                <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
                  <button type="button" onClick={() => setEditing({ item: ev, type: 'event' })} className="admin-chip-btn">Manage</button>
                  {ev.phone && (
                    <a href={buildWhatsAppLink(ev, 'event', 'followup', settings)} target="_blank" rel="noopener noreferrer" className="admin-chip-btn whatsapp">WhatsApp</a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {showCreate && (
        <CreateStayModal
          rooms={rooms}
          todayStr={todayStr}
          onClose={() => {
            setShowCreate(false);
            if (onNewHandled) onNewHandled();
          }}
          onCreated={async (msg) => {
            onNotify(msg, 'success');
            setShowCreate(false);
            if (onNewHandled) onNewHandled();
            await onReload();
          }}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}

      {editing && (
        <EditBookingModal
          record={editing.item}
          type={editing.type}
          rooms={rooms}
          onClose={() => setEditing(null)}
          onSaved={async (msg) => {
            onNotify(msg, 'success');
            setEditing(null);
            await onReload();
          }}
          onDelete={() => handleDelete(editing.type, editing.item)}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}
    </div>
  );
}

function CreateStayModal({ rooms, todayStr, onClose, onCreated, onError }) {
  const [tomorrow] = useState(getTomorrowIST);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [roomName, setRoomName] = useState(rooms[0]?.name || 'Garden View Cottage');
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(tomorrow);
  const [guests, setGuests] = useState('2');
  const [source, setSource] = useState('phone');
  const [status, setStatus] = useState('confirmed');
  const [quotedAmount, setQuotedAmount] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [adminNotes, setAdminNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createAdminStayBooking({
        name, phone, email, roomName, checkIn, checkOut, guests, source, status,
        quotedAmount, advancePaid, paymentMethod, adminNotes
      });
      await onCreated(`Booking ${res.bookingReference} created.`);
    } catch (err) {
      onError(err.message || 'Could not create booking.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2>New Phone / WhatsApp / Walk-in Booking</h2>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          <div className="admin-field">
            <label>Guest Name *</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          </div>
          <div className="admin-field">
            <label>Phone / WhatsApp *</label>
            <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" />
          </div>
          <div className="admin-field">
            <label>Cottage / Room *</label>
            <select value={roomName} onChange={(e) => setRoomName(e.target.value)}>
              {rooms.map((r) => <option key={r.id} value={r.name}>{r.name} ({formatINR(r.price)}/night)</option>)}
            </select>
          </div>
          <div className="admin-field">
            <label>Booking Source</label>
            <select value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="phone">Phone Call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="walkin">Walk-in</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Check-in Date *</label>
            <input type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Check-out Date *</label>
            <input type="date" required value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Guests</label>
            <input type="number" min="1" max="50" value={guests} onChange={(e) => setGuests(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Booking Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
              <option value="checked_in">Checked In</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Total Amount (INR, blank = auto)</label>
            <input type="number" min="0" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} placeholder="Auto-calculated from room rate" />
          </div>
          <div className="admin-field">
            <label>Advance Received (INR)</label>
            <input type="number" min="0" value={advancePaid} onChange={(e) => setAdvancePaid(e.target.value)} placeholder="0" />
          </div>
          <div className="admin-field">
            <label>Advance Method</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Email (optional)</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guest@email.com" />
          </div>
          <div className="admin-field full">
            <label>Special Requests / Notes</label>
            <textarea rows="2" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Meal preferences, extra bed, arrival time..." />
          </div>
          <div className="admin-modal-actions full">
            <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="admin-btn-primary">{saving ? 'Saving...' : 'Create Booking'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditBookingModal({ record, type, rooms, onClose, onSaved, onDelete, onError }) {
  const [name, setName] = useState(record.name || '');
  const [phone, setPhone] = useState(record.phone || '');
  const [status, setStatus] = useState(record.status || 'pending');
  const [roomName, setRoomName] = useState(record.room_name || rooms[0]?.name || '');
  const [checkIn, setCheckIn] = useState(record.check_in || record.date || '');
  const [checkOut, setCheckOut] = useState(record.check_out || '');
  const [guests, setGuests] = useState(String(record.guests || record.expected_guests || '2'));
  const [eventDate, setEventDate] = useState(record.event_date || '');
  const [quotedAmount, setQuotedAmount] = useState(String(record.quoted_amount || 0));
  const [adminNotes, setAdminNotes] = useState(record.admin_notes || '');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (status === 'cancelled' && record.status !== 'cancelled') {
      if (!window.confirm('Confirm cancelling this booking?')) return;
    }
    setSaving(true);
    try {
      if (type === 'stay') {
        await updateStayBookingDetails(record.id, {
          name,
          phone,
          status,
          room_name: roomName,
          check_in: checkIn,
          check_out: checkOut,
          guests,
          quoted_amount: Number(quotedAmount) || 0,
          admin_notes: adminNotes
        });
      } else {
        await updateEventBookingDetails(record.id, {
          status,
          event_date: eventDate,
          expected_guests: guests,
          quoted_amount: Number(quotedAmount) || 0,
          admin_notes: adminNotes
        });
      }
      await onSaved('Booking updated successfully.');
    } catch (err) {
      onError(err.message || 'Could not update booking.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2>Edit Booking · {record.booking_reference || `#${record.id}`}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          {type === 'stay' && (
            <>
              <div className="admin-field">
                <label>Guest Name</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>Phone</label>
                <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>Cottage / Room</label>
                <select value={roomName} onChange={(e) => setRoomName(e.target.value)}>
                  {rooms.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                </select>
              </div>
              <div className="admin-field">
                <label>Guests</label>
                <input type="text" value={guests} onChange={(e) => setGuests(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>Check-in</label>
                <input type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>Check-out</label>
                <input type="date" required value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} />
              </div>
            </>
          )}
          {type === 'event' && (
            <>
              <div className="admin-field">
                <label>Event Date</label>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} />
              </div>
              <div className="admin-field">
                <label>Expected Guests</label>
                <input type="text" value={guests} onChange={(e) => setGuests(e.target.value)} />
              </div>
            </>
          )}
          <div className="admin-field">
            <label>Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="pending">Pending</option>
              <option value="confirmed">Confirmed</option>
              <option value="checked_in">Checked In</option>
              <option value="checked_out">Checked Out</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
          <div className="admin-field">
            <label>Total Booking Amount (INR)</label>
            <input type="number" min="0" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} />
          </div>
          <div className="admin-field full">
            <label>Special Requests / Resort Notes</label>
            <textarea rows="3" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} />
          </div>
          <div className="admin-modal-actions full" style={{ justifyContent: 'space-between' }}>
            <button type="button" onClick={onDelete} className="admin-btn-danger">Delete Booking</button>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
              <button type="submit" disabled={saving} className="admin-btn-primary">{saving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

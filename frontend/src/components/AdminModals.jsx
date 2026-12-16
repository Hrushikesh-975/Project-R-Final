import { useEffect, useState } from 'react';
import { roomsData } from '../data/roomsData';
import { resortInfo } from '../data/resortInfo';
import { PhoneIcon, CloseIcon } from './Icons';
import { PAYMENT_LABELS, buildWhatsAppLink } from '../utils/adminHelpers';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openPrintSlip(booking, type) {
  const ref = booking.booking_reference || (type === 'stay' ? `ANR-S${booking.id}` : `ANR-E${booking.id}`);
  const total = Number(booking.quoted_amount) || 0;
  const advance = Number(booking.advance_paid) || 0;
  const balance = Math.max(0, total - advance);
  const win = window.open('', '_blank', 'width=720,height=840');
  if (!win) {
    alert('Please allow pop-ups to print the booking slip.');
    return;
  }

  const rowsHtml = type === 'stay'
    ? `
      <tr><th>Accommodation</th><td>${escapeHtml(booking.room_name || 'General Stay')}</td></tr>
      <tr><th>Check-in</th><td>${escapeHtml(booking.check_in || booking.date)} (${escapeHtml(resortInfo.checkIn)})</td></tr>
      <tr><th>Check-out</th><td>${escapeHtml(booking.check_out || '-')} (${escapeHtml(resortInfo.checkOut)})</td></tr>
      <tr><th>Guests</th><td>${escapeHtml(booking.guests)}</td></tr>
    `
    : `
      <tr><th>Event Type</th><td>${escapeHtml(booking.event_type)}</td></tr>
      <tr><th>Event Date</th><td>${escapeHtml(booking.event_date)}</td></tr>
      <tr><th>Expected Guests</th><td>${escapeHtml(booking.expected_guests || '-')}</td></tr>
      <tr><th>Preferences</th><td>Stay: ${escapeHtml(booking.accommodation_req)} | Food: ${escapeHtml(booking.food_req)} | Decor: ${escapeHtml(booking.decoration_req)}</td></tr>
    `;

  win.document.write(`<!doctype html>
  <html>
    <head>
      <title>${escapeHtml(ref)} - ${escapeHtml(resortInfo.name)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 32px; color: #173d2b; max-width: 680px; margin: 0 auto; }
        .header { border-bottom: 2px solid #173d2b; padding-bottom: 14px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end; }
        h1 { margin: 0; font-size: 22px; }
        .meta { font-size: 12px; color: #555; margin-top: 4px; }
        .badge { background: #e8f5e9; color: #1b5e20; padding: 4px 12px; border-radius: 20px; font-weight: bold; font-size: 12px; text-transform: uppercase; }
        table { width: 100%; border-collapse: collapse; margin: 16px 0; }
        th, td { text-align: left; padding: 10px 12px; border: 1px solid #ddd; font-size: 14px; }
        th { background: #f6f8f6; width: 34%; }
        .footer { margin-top: 28px; font-size: 12px; color: #666; border-top: 1px solid #ddd; padding-top: 12px; }
        @media print { button { display: none; } }
      </style>
    </head>
    <body>
      <div class="header">
        <div>
          <h1>${escapeHtml(resortInfo.name)}</h1>
          <div class="meta">${escapeHtml(resortInfo.address)}<br/>Phone: ${escapeHtml(resortInfo.phone)} | Email: ${escapeHtml(resortInfo.email)}</div>
        </div>
        <div>
          <div style="font-weight:bold; font-size:15px; margin-bottom:4px;">${escapeHtml(ref)}</div>
          <span class="badge">${escapeHtml(booking.status || 'new')}</span>
        </div>
      </div>
      <table>
        <tr><th>Guest Name</th><td>${escapeHtml(booking.name)}</td></tr>
        <tr><th>Phone / WhatsApp</th><td>${escapeHtml(booking.phone || '-')}</td></tr>
        ${booking.email ? `<tr><th>Email</th><td>${escapeHtml(booking.email)}</td></tr>` : ''}
        ${rowsHtml}
        <tr><th>Total Amount</th><td>₹${total.toLocaleString('en-IN')}</td></tr>
        <tr><th>Advance Paid</th><td>₹${advance.toLocaleString('en-IN')} (${escapeHtml(PAYMENT_LABELS[booking.payment_status] || 'Unpaid')})</td></tr>
        <tr><th>Balance Due</th><td><strong>₹${balance.toLocaleString('en-IN')}</strong></td></tr>
        ${booking.message ? `<tr><th>Guest Note</th><td>${escapeHtml(booking.message)}</td></tr>` : ''}
        ${booking.admin_notes ? `<tr><th>Resort Remarks</th><td>${escapeHtml(booking.admin_notes)}</td></tr>` : ''}
      </table>
      <div class="footer">
        Generated on ${new Date().toLocaleString()} · Carry valid Govt ID at check-in.
      </div>
      <div style="margin-top:16px;">
        <button onclick="window.print()" style="padding:10px 18px; background:#173d2b; color:#fff; border:none; border-radius:8px; cursor:pointer; font-weight:bold;">Print / Save PDF</button>
      </div>
    </body>
  </html>`);
  win.document.close();
}

export function BookingDetailModal({ booking, type, onClose, onSave, onDelete }) {
  const [status, setStatus] = useState(booking.status || 'new');
  const [quotedAmount, setQuotedAmount] = useState(String(booking.quoted_amount || ''));
  const [advancePaid, setAdvancePaid] = useState(String(booking.advance_paid || ''));
  const [paymentStatus, setPaymentStatus] = useState(booking.payment_status || 'unpaid');
  const [adminNotes, setAdminNotes] = useState(booking.admin_notes || '');

  // Stay editable fields
  const [roomName, setRoomName] = useState(booking.room_name || 'Garden View Cottage');
  const [guests, setGuests] = useState(String(booking.guests || '2'));
  const [checkIn, setCheckIn] = useState(booking.check_in || booking.date || '');
  const [checkOut, setCheckOut] = useState(booking.check_out || '');

  // Event editable fields
  const [eventType, setEventType] = useState(booking.event_type || 'Destination Wedding');
  const [eventDate, setEventDate] = useState(booking.event_date || '');
  const [expectedGuests, setExpectedGuests] = useState(booking.expected_guests || '');

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const ref = booking.booking_reference || (type === 'stay' ? `ANR-S${booking.id}` : `ANR-E${booking.id}`);
  const totalNum = Number(quotedAmount) || 0;
  const advanceNum = Number(advancePaid) || 0;
  const balanceDue = Math.max(0, totalNum - advanceNum);

  const previewRecord = {
    ...booking,
    status,
    quoted_amount: totalNum,
    advance_paid: advanceNum,
    payment_status: paymentStatus,
    admin_notes: adminNotes,
    room_name: roomName,
    guests,
    check_in: checkIn,
    check_out: checkOut,
    event_type: eventType,
    event_date: eventDate,
    expected_guests: expectedGuests
  };

  const handleAdvanceChange = (val) => {
    setAdvancePaid(val);
    const adv = Number(val) || 0;
    const tot = Number(quotedAmount) || 0;
    if (adv <= 0) setPaymentStatus('unpaid');
    else if (tot > 0 && adv >= tot) setPaymentStatus('paid');
    else setPaymentStatus('advance_paid');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (type === 'stay' && checkIn && checkOut && checkOut <= checkIn) {
      setErrorMsg('Check-out date must be after check-in date.');
      return;
    }

    setSaving(true);
    try {
      const payload = type === 'stay'
        ? {
            status,
            quoted_amount: totalNum,
            advance_paid: advanceNum,
            payment_status: paymentStatus,
            admin_notes: adminNotes,
            room_name: roomName,
            guests,
            check_in: checkIn,
            check_out: checkOut
          }
        : {
            status,
            quoted_amount: totalNum,
            advance_paid: advanceNum,
            payment_status: paymentStatus,
            admin_notes: adminNotes,
            event_type: eventType,
            event_date: eventDate,
            expected_guests: expectedGuests
          };
      await onSave(type, booking.id, payload);
      onClose();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleCopySummary = async () => {
    const lines = [
      `Ref: ${ref} (${status.toUpperCase()})`,
      `Guest: ${booking.name} | Phone: ${booking.phone}`,
      booking.email ? `Email: ${booking.email}` : null,
      type === 'stay'
        ? `Stay: ${roomName} | Guests: ${guests} | In: ${checkIn} | Out: ${checkOut}`
        : `Event: ${eventType} | Date: ${eventDate} | Guests: ${expectedGuests || '-'} | Stay: ${booking.accommodation_req} | Food: ${booking.food_req} | Decor: ${booking.decoration_req}`,
      totalNum > 0 ? `Total: ₹${totalNum.toLocaleString('en-IN')} | Advance: ₹${advanceNum.toLocaleString('en-IN')} | Balance: ₹${balanceDue.toLocaleString('en-IN')} (${PAYMENT_LABELS[paymentStatus]})` : null,
      booking.message ? `Guest Note: ${booking.message}` : null,
      adminNotes ? `Admin Note: ${adminNotes}` : null
    ].filter(Boolean).join('\n');

    try {
      await navigator.clipboard.writeText(lines);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      alert(lines);
    }
  };

  return (
    <div
      className="booking-modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
      }}
    >
      <div
        className="booking-modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: '24px', maxWidth: '650px', width: '100%',
          maxHeight: '92vh', overflowY: 'auto', padding: '24px', position: 'relative', boxShadow: '0 25px 50px rgba(0,0,0,0.3)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px', paddingBottom: '12px', borderBottom: '1px solid var(--border)' }}>
          <div>
            <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.75rem', letterSpacing: '1.5px', textTransform: 'uppercase' }}>
              {ref} · {type === 'stay' ? 'Stay Enquiry' : 'Event Enquiry'}
            </span>
            <h2 style={{ fontFamily: "'Playfair Display', serif", color: 'var(--forest)', fontSize: '1.5rem', margin: '4px 0 0' }}>
              {booking.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close booking details"
            style={{ width: '38px', height: '38px', borderRadius: '50%', background: '#f3f3f3', color: '#333', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div style={{ background: 'var(--cream)', border: '1px solid var(--border)', borderRadius: '14px', padding: '12px 14px', marginBottom: '14px', fontSize: '0.86rem', lineHeight: 1.55 }}>
          <div><strong>Phone:</strong> {booking.phone || '-'} {booking.email ? `| Email: ${booking.email}` : ''}</div>
          {type === 'event' && (
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
              <span className="admin-pref-chip">Stay: {booking.accommodation_req || 'no'}</span>
              <span className="admin-pref-chip">Food: {booking.food_req || 'yes'}</span>
              <span className="admin-pref-chip">Decor: {booking.decoration_req || 'no'}</span>
            </div>
          )}
          {booking.message && (
            <div style={{ marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed var(--border)', color: 'var(--muted)' }}>
              <strong>Guest Note:</strong> {booking.message}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
          {booking.phone && (
            <>
              <a href={`tel:+${String(booking.phone).replace(/\D/g, '')}`} className="admin-action-chip" style={{ background: 'var(--forest)', color: '#fff' }}>
                <PhoneIcon size={14} /> Call
              </a>
              <a href={buildWhatsAppLink(previewRecord, type, 'confirm')} target="_blank" rel="noopener noreferrer" className="admin-action-chip" style={{ background: '#25D366', color: '#fff' }}>
                WhatsApp Confirm
              </a>
              <a href={buildWhatsAppLink(previewRecord, type, 'followup')} target="_blank" rel="noopener noreferrer" className="admin-action-chip" style={{ background: '#e8f5e9', color: '#1b5e20', border: '1px solid #a5d6a7' }}>
                WhatsApp Follow-up
              </a>
            </>
          )}
          <button type="button" onClick={handleCopySummary} className="admin-action-chip" style={{ background: '#f5f5f5', color: '#333', border: '1px solid #ddd' }}>
            {copied ? 'Copied!' : 'Copy Summary'}
          </button>
          <button type="button" onClick={() => openPrintSlip(previewRecord, type)} className="admin-action-chip" style={{ background: '#f5f5f5', color: '#333', border: '1px solid #ddd' }}>
            Print Slip
          </button>
        </div>

        {errorMsg && (
          <div style={{ background: '#ffebee', color: '#c62828', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '12px' }}>
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSave} style={{ display: 'grid', gap: '12px' }}>
          {type === 'stay' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Check-in</label>
                <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Check-out</label>
                <input type="date" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Cottage</label>
                <select value={roomName} onChange={(e) => setRoomName(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                  {roomsData.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                  <option value="General Stay">General Stay</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Guests</label>
                <input type="text" value={guests} onChange={(e) => setGuests(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Occasion</label>
                <select value={eventType} onChange={(e) => setEventType(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                  <option value="Destination Wedding">Destination Wedding</option>
                  <option value="Birthday Celebration">Birthday Celebration</option>
                  <option value="Anniversary">Anniversary</option>
                  <option value="Corporate Retreat">Corporate Retreat</option>
                  <option value="One-Day Picnic">One-Day Picnic</option>
                  <option value="Other Celebration">Other Celebration</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Event Date</label>
                <input type="date" value={eventDate} onChange={(e) => setEventDate(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Expected Guests</label>
                <input type="text" value={expectedGuests} onChange={(e) => setExpectedGuests(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Booking Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="confirmed">Confirmed</option>
                <option value="cancelled">Cancelled</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Total Amount (₹)</label>
              <input type="number" min="0" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} placeholder="0" style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Advance Paid (₹)</label>
              <input type="number" min="0" value={advancePaid} onChange={(e) => handleAdvanceChange(e.target.value)} placeholder="0" style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Payment Status</label>
              <select value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)} style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                <option value="unpaid">Unpaid</option>
                <option value="advance_paid">Advance Paid</option>
                <option value="paid">Fully Paid</option>
              </select>
            </div>
          </div>

          {totalNum > 0 && (
            <div style={{ background: '#f4f9f4', border: '1px solid #c8e6c9', borderRadius: '10px', padding: '9px 12px', fontSize: '0.84rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
              <span>Total: <strong>₹{totalNum.toLocaleString('en-IN')}</strong></span>
              <span>Advance: <strong>₹{advanceNum.toLocaleString('en-IN')}</strong></span>
              <span style={{ color: balanceDue > 0 ? '#c62828' : '#2e7d32' }}>
                Balance Due: <strong>₹{balanceDue.toLocaleString('en-IN')}</strong>
              </span>
            </div>
          )}

          <div>
            <label style={{ display: 'block', fontSize: '0.76rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Internal Admin Notes (Room #, UPI Ref, Meal Preference)</label>
            <textarea rows="3" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="e.g. Advance ₹2000 received via UPI, Cottage #2 allotted, veg dinner requested..." style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px', resize: 'vertical' }} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '4px' }}>
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Permanently delete ${ref} for ${booking.name}?`)) {
                  onDelete(type, booking.id);
                  onClose();
                }
              }}
              style={{ background: '#ffebee', color: '#c62828', padding: '10px 16px', borderRadius: '10px', fontWeight: 700, fontSize: '0.85rem' }}
            >
              Delete Record
            </button>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="button" onClick={onClose} style={{ background: '#eee', color: '#333', padding: '10px 18px', borderRadius: '10px', fontWeight: 600 }}>Cancel</button>
              <button type="submit" disabled={saving} className="primary-btn" style={{ borderRadius: '10px' }}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function NewBookingModal({ onClose, onCreate }) {
  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  const [bookingType, setBookingType] = useState('stay');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(tomorrowStr);
  const [guests, setGuests] = useState('2');
  const [roomName, setRoomName] = useState(roomsData[0].name);
  const [eventType, setEventType] = useState('Destination Wedding');
  const [eventDate, setEventDate] = useState(todayStr);
  const [expectedGuests, setExpectedGuests] = useState('50-100');
  const [status, setStatus] = useState('confirmed');
  const [quotedAmount, setQuotedAmount] = useState('');
  const [advancePaid, setAdvancePaid] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = bookingType === 'stay'
        ? {
            name, phone, email, checkIn, checkOut, guests, roomName, status,
            quotedAmount: Number(quotedAmount) || 0,
            advancePaid: Number(advancePaid) || 0,
            adminNotes
          }
        : {
            name, phone, email, eventType, date: eventDate, expectedGuests, status,
            quotedAmount: Number(quotedAmount) || 0,
            advancePaid: Number(advancePaid) || 0,
            adminNotes
          };
      await onCreate(bookingType, payload);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to add booking.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="booking-modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(0,0,0,0.65)',
        backdropFilter: 'blur(6px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px'
      }}
    >
      <div
        className="booking-modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#fff', borderRadius: '24px', maxWidth: '580px', width: '100%',
          maxHeight: '90vh', overflowY: 'auto', padding: '24px', boxShadow: '0 25px 50px rgba(0,0,0,0.3)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ fontFamily: "'Playfair Display', serif", color: 'var(--forest)', fontSize: '1.5rem', margin: 0 }}>
            Add Walk-In / Phone Booking
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#f3f3f3', color: '#333', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon size={18} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
          <button type="button" onClick={() => setBookingType('stay')} style={{ flex: 1, padding: '10px', borderRadius: '10px', fontWeight: 700, background: bookingType === 'stay' ? 'var(--forest)' : '#eee', color: bookingType === 'stay' ? '#fff' : '#333' }}>
            Stay Booking
          </button>
          <button type="button" onClick={() => setBookingType('event')} style={{ flex: 1, padding: '10px', borderRadius: '10px', fontWeight: 700, background: bookingType === 'event' ? 'var(--forest)' : '#eee', color: bookingType === 'event' ? '#fff' : '#333' }}>
            Event Booking
          </button>
        </div>

        {error && (
          <div style={{ background: '#ffebee', color: '#c62828', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '12px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '12px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Guest Name *</label>
              <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Phone / WhatsApp *</label>
              <input type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="9876543210" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
          </div>

          {bookingType === 'stay' ? (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Check-in *</label>
                  <input type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Check-out *</label>
                  <input type="date" required value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Cottage</label>
                  <select value={roomName} onChange={(e) => setRoomName(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                    {roomsData.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
                    <option value="General Stay">General Stay</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Guests</label>
                  <input type="number" min="1" max="50" value={guests} onChange={(e) => setGuests(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
                </div>
              </div>
            </>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Occasion</label>
                <select value={eventType} onChange={(e) => setEventType(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                  <option value="Destination Wedding">Destination Wedding</option>
                  <option value="Birthday Celebration">Birthday Celebration</option>
                  <option value="Anniversary">Anniversary</option>
                  <option value="Corporate Retreat">Corporate Retreat</option>
                  <option value="One-Day Picnic">One-Day Picnic</option>
                  <option value="Other Celebration">Other Celebration</option>
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Event Date *</label>
                <input type="date" required value={eventDate} onChange={(e) => setEventDate(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Expected Guests</label>
                <input type="text" value={expectedGuests} onChange={(e) => setExpectedGuests(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Status</label>
              <select value={status} onChange={(e) => setStatus(e.target.value)} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }}>
                <option value="confirmed">Confirmed</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Total Amount (₹)</label>
              <input type="number" min="0" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} placeholder="Optional" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Advance Paid (₹)</label>
              <input type="number" min="0" value={advancePaid} onChange={(e) => setAdvancePaid(e.target.value)} placeholder="0" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--forest)', marginBottom: '4px' }}>Email (optional) &amp; Notes</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="guest@email.com (optional)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px', marginBottom: '8px' }} />
            <textarea rows="2" value={adminNotes} onChange={(e) => setAdminNotes(e.target.value)} placeholder="Internal notes (advance, room preference, etc.)" style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #ccc', fontSize: '15px' }} />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '4px' }}>
            <button type="button" onClick={onClose} style={{ background: '#eee', color: '#333', padding: '10px 18px', borderRadius: '10px', fontWeight: 600 }}>Cancel</button>
            <button type="submit" disabled={saving} className="primary-btn" style={{ borderRadius: '10px' }}>
              {saving ? 'Saving...' : 'Create Booking'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

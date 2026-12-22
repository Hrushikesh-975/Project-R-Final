import { useState } from 'react';
import {
  convertEnquiryToBooking,
  deleteAdminEnquiry,
  updateAdminEnquiry
} from '../../services/api';
import {
  ENQUIRY_STATUS_META,
  formatDDMMYYYY,
  formatINR,
  getTodayIST,
  getTomorrowIST
} from '../../utils/adminHelpers';
import { CloseIcon, PhoneIcon } from '../Icons';

export default function AdminEnquiriesTab({ enquiries, rooms, settings, onReload, onNotify }) {
  const [filterStatus, setFilterStatus] = useState('all');
  const [convertTarget, setConvertTarget] = useState(null);

  const filtered = enquiries.filter((e) => filterStatus === 'all' || e.status === filterStatus);

  const handleStatusChange = async (enq, status) => {
    try {
      await updateAdminEnquiry(enq.id, { status });
      onNotify(`Enquiry marked as ${ENQUIRY_STATUS_META[status]?.label || status}.`, 'success');
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Failed to update enquiry.', 'error');
    }
  };

  const handleDelete = async (enq) => {
    if (!window.confirm(`Delete enquiry from ${enq.name}?`)) return;
    try {
      await deleteAdminEnquiry(enq.id);
      onNotify('Enquiry deleted.', 'success');
      await onReload();
    } catch (err) {
      onNotify(err.message || 'Failed to delete enquiry.', 'error');
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-toolbar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {['all', 'new', 'contacted', 'resolved'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`admin-pill-btn ${filterStatus === st ? 'active' : ''}`}
              style={{ textTransform: 'capitalize' }}
            >
              {st} {st === 'all' ? `(${enquiries.length})` : `(${enquiries.filter((x) => x.status === st).length})`}
            </button>
          ))}
        </div>
      </div>

      <div className="admin-card">
        {filtered.length === 0 ? (
          <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px 0' }}>
            No website enquiries in this view yet.
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {filtered.map((enq) => {
              const meta = ENQUIRY_STATUS_META[enq.status] || ENQUIRY_STATUS_META.new;
              const digits = String(enq.phone || '').replace(/\D/g, '');
              const waDigits = digits.length === 10 ? `91${digits}` : digits;
              const waText = encodeURIComponent(`Namaste ${enq.name}, thank you for contacting ${settings.name} regarding "${enq.subject}". How may we assist you?`);
              return (
                <div key={enq.id} style={{ border: '1px solid var(--border)', borderRadius: '14px', padding: '16px', background: '#fcfdfc' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1.05rem', color: 'var(--forest)' }}>{enq.name}</strong>
                        <span style={{ background: meta.bg, color: meta.color, padding: '2px 10px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 700 }}>
                          {meta.label}
                        </span>
                        {enq.converted_booking_ref && (
                          <span style={{ background: '#e8f5e9', color: '#1b5e20', padding: '2px 10px', borderRadius: '50px', fontSize: '0.72rem', fontWeight: 700 }}>
                            Converted: {enq.converted_booking_ref}
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--muted)', marginTop: '3px' }}>
                        Phone: <strong>{enq.phone}</strong> {enq.email ? `· Email: ${enq.email}` : ''} · Date: {formatDDMMYYYY(enq.created_at)}
                      </div>
                    </div>

                    <select
                      value={enq.status || 'new'}
                      onChange={(e) => handleStatusChange(enq, e.target.value)}
                      className="admin-input"
                      style={{ width: 'auto', padding: '6px 10px', fontSize: '0.82rem' }}
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>

                  <div style={{ marginTop: '10px', fontSize: '0.88rem', lineHeight: 1.55 }}>
                    <strong>{enq.subject}:</strong> {enq.message}
                  </div>

                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                    <a href={`tel:+${waDigits}`} className="admin-chip-btn">
                      <PhoneIcon size={12} /> Call
                    </a>
                    <a href={`https://wa.me/${waDigits}?text=${waText}`} target="_blank" rel="noopener noreferrer" className="admin-chip-btn whatsapp">
                      WhatsApp
                    </a>
                    {!enq.converted_booking_ref && (
                      <button type="button" onClick={() => setConvertTarget(enq)} className="admin-chip-btn green">
                        Convert to Booking
                      </button>
                    )}
                    <button type="button" onClick={() => handleDelete(enq)} className="admin-chip-btn danger">
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {convertTarget && (
        <ConvertEnquiryModal
          enquiry={convertTarget}
          rooms={rooms}
          onClose={() => setConvertTarget(null)}
          onConverted={async (msg) => {
            onNotify(msg, 'success');
            setConvertTarget(null);
            await onReload();
          }}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}
    </div>
  );
}

function ConvertEnquiryModal({ enquiry, rooms, onClose, onConverted, onError }) {
  const [todayStr] = useState(getTodayIST);
  const [tomorrowStr] = useState(getTomorrowIST);

  const [roomName, setRoomName] = useState(enquiry.room_name || rooms[0]?.name || 'Garden View Cottage');
  const [checkIn, setCheckIn] = useState(enquiry.preferred_date || todayStr);
  const [checkOut, setCheckOut] = useState(tomorrowStr);
  const [guests, setGuests] = useState(enquiry.guests || '2');
  const [status, setStatus] = useState('confirmed');
  const [quotedAmount, setQuotedAmount] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await convertEnquiryToBooking(enquiry.id, {
        roomName, checkIn, checkOut, guests, status, quotedAmount
      });
      await onConverted(res.message || 'Enquiry converted to booking.');
    } catch (err) {
      onError(err.message || 'Failed to convert enquiry.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" style={{ maxWidth: '480px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <h2>Convert Enquiry to Booking · {enquiry.name}</h2>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          <div className="admin-field full">
            <label>Cottage / Room</label>
            <select value={roomName} onChange={(e) => setRoomName(e.target.value)}>
              {rooms.map((r) => <option key={r.id} value={r.name}>{r.name} ({formatINR(r.price)}/night)</option>)}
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
            <input type="text" value={guests} onChange={(e) => setGuests(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Booking Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="confirmed">Confirmed</option>
              <option value="pending">Pending</option>
            </select>
          </div>
          <div className="admin-field full">
            <label>Total Amount (INR, blank = auto-calculated)</label>
            <input type="number" min="0" value={quotedAmount} onChange={(e) => setQuotedAmount(e.target.value)} placeholder="Auto" />
          </div>
          <div className="admin-modal-actions full">
            <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="admin-btn-primary">{saving ? 'Converting...' : 'Create Booking'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

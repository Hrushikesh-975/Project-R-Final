import { useCallback, useEffect, useState } from 'react';
import {
  deleteAdminPayment,
  getAdminPayments,
  recordAdminPayment,
  updateStayBookingDetails
} from '../../services/api';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_META,
  downloadBookingReceipt,
  formatDDMMYYYY,
  formatINR,
  getTodayIST
} from '../../utils/adminHelpers';
import { CloseIcon } from '../Icons';

export default function AdminPaymentsTab({ settings, onNotify, onReloadBookings }) {
  const [payments, setPayments] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [recordTarget, setRecordTarget] = useState(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminPayments();
      setPayments(res.payments || []);
      setBookings(res.bookings || []);
    } catch (err) {
      onNotify(err.message || 'Failed to load payment records.', 'error');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPayments();
    }, 0);
    return () => clearTimeout(timer);
  }, [loadPayments]);

  const handlePaymentStatusUpdate = async (booking, nextPayStatus) => {
    try {
      await updateStayBookingDetails(booking.id, { payment_status: nextPayStatus });
      onNotify(`Payment status updated for ${booking.name}.`, 'success');
      await loadPayments();
      if (onReloadBookings) await onReloadBookings();
    } catch (err) {
      onNotify(err.message || 'Failed to update payment status.', 'error');
    }
  };

  const handleDeletePayment = async (p) => {
    if (!window.confirm(`Remove ${formatINR(p.amount)} payment record for ${p.guest_name}? Balance will be recalculated.`)) return;
    try {
      await deleteAdminPayment(p.id);
      onNotify('Payment record deleted.', 'success');
      await loadPayments();
      if (onReloadBookings) await onReloadBookings();
    } catch (err) {
      onNotify(err.message || 'Failed to delete payment record.', 'error');
    }
  };

  return (
    <div className="admin-section" style={{ display: 'grid', gap: '22px' }}>
      {/* Booking Balances & Receipts */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Booking Balances &amp; Advance Collection</h2>
            <p>Record Cash, UPI, or Bank Transfer payments and download booking receipts.</p>
          </div>
        </div>

        {loading ? (
          <p style={{ color: 'var(--muted)' }}>Loading payments...</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Booking Ref</th>
                  <th>Guest</th>
                  <th>Total</th>
                  <th>Paid / Advance</th>
                  <th>Balance</th>
                  <th>Payment Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--muted)' }}>No bookings found.</td></tr>
                ) : bookings.map((b) => {
                  const total = Number(b.quoted_amount) || 0;
                  const paid = Number(b.advance_paid) || 0;
                  const balance = Math.max(0, total - paid);
                  const meta = PAYMENT_STATUS_META[b.payment_status] || PAYMENT_STATUS_META.unpaid;
                  const historyForBooking = payments.filter((p) => p.booking_type === 'stay' && p.booking_id === b.id);
                  return (
                    <tr key={b.id}>
                      <td><strong>{b.booking_reference || `ANR-S${b.id}`}</strong></td>
                      <td>
                        <strong>{b.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>{b.room_name} · {formatDDMMYYYY(b.check_in || b.date)}</div>
                      </td>
                      <td><strong>{formatINR(total)}</strong></td>
                      <td>{formatINR(paid)}</td>
                      <td style={{ color: balance > 0 ? '#b71c1c' : '#1b5e20', fontWeight: 700 }}>{formatINR(balance)}</td>
                      <td>
                        <select
                          value={b.payment_status || 'unpaid'}
                          onChange={(e) => handlePaymentStatusUpdate(b, e.target.value)}
                          style={{ background: meta.bg, color: meta.color, border: '1px solid #ddd', padding: '4px 8px', borderRadius: '8px', fontWeight: 700, fontSize: '0.76rem' }}
                        >
                          <option value="unpaid">Unpaid</option>
                          <option value="partially_paid">Partially Paid</option>
                          <option value="paid">Paid</option>
                        </select>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button type="button" onClick={() => setRecordTarget(b)} className="admin-chip-btn green">+ Record Payment</button>
                          <button type="button" onClick={() => downloadBookingReceipt(b, historyForBooking, settings)} className="admin-chip-btn">Download Receipt</button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payment History Ledger */}
      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Payment History ({payments.length})</h2>
            <p>All recorded Cash, UPI, and Bank Transfer transactions.</p>
          </div>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date (DD/MM/YYYY)</th>
                <th>Booking Ref</th>
                <th>Guest</th>
                <th>Method</th>
                <th>Reference / Note</th>
                <th>Amount</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {payments.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--muted)' }}>No payments recorded yet.</td></tr>
              ) : payments.map((p) => (
                <tr key={p.id}>
                  <td>{formatDDMMYYYY(p.payment_date)}</td>
                  <td><strong>{p.booking_reference}</strong></td>
                  <td>{p.guest_name}</td>
                  <td>{PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method}</td>
                  <td>{p.reference_note || '-'}</td>
                  <td><strong style={{ color: '#1b5e20' }}>{formatINR(p.amount)}</strong></td>
                  <td>
                    <button type="button" onClick={() => handleDeletePayment(p)} className="admin-chip-btn danger">Remove</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {recordTarget && (
        <RecordPaymentModal
          booking={recordTarget}
          onClose={() => setRecordTarget(null)}
          onSaved={async (msg) => {
            onNotify(msg, 'success');
            setRecordTarget(null);
            await loadPayments();
            if (onReloadBookings) await onReloadBookings();
          }}
          onError={(msg) => onNotify(msg, 'error')}
        />
      )}
    </div>
  );
}

function RecordPaymentModal({ booking, onClose, onSaved, onError }) {
  const total = Number(booking.quoted_amount) || 0;
  const paid = Number(booking.advance_paid) || 0;
  const remaining = Math.max(0, total - paid);

  const [amount, setAmount] = useState(remaining > 0 ? String(remaining) : '');
  const [paymentMethod, setPaymentMethod] = useState('upi');
  const [paymentDate, setPaymentDate] = useState(getTodayIST());
  const [referenceNote, setReferenceNote] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await recordAdminPayment({
        bookingType: 'stay',
        bookingId: booking.id,
        amount: Number(amount),
        paymentMethod,
        paymentDate,
        referenceNote
      });
      await onSaved(res.message || 'Payment recorded.');
    } catch (err) {
      onError(err.message || 'Failed to record payment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="admin-modal-backdrop" onClick={onClose}>
      <div className="admin-modal-card" style={{ maxWidth: '460px' }} onClick={(e) => e.stopPropagation()}>
        <div className="admin-modal-head">
          <div>
            <h2>Record Payment</h2>
            <span style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>{booking.booking_reference} · {booking.name} (Balance: {formatINR(remaining)})</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close"><CloseIcon size={18} /></button>
        </div>
        <form onSubmit={handleSubmit} className="admin-form-grid">
          <div className="admin-field">
            <label>Amount Received (INR) *</label>
            <input type="number" min="1" required value={amount} onChange={(e) => setAmount(e.target.value)} />
          </div>
          <div className="admin-field">
            <label>Payment Method *</label>
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>
          <div className="admin-field full">
            <label>Payment Date</label>
            <input type="date" required value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} />
          </div>
          <div className="admin-field full">
            <label>Transaction Ref / Note</label>
            <input type="text" value={referenceNote} onChange={(e) => setReferenceNote(e.target.value)} placeholder="e.g. GPay UTR #12345 or Advance Cash" />
          </div>
          <div className="admin-modal-actions full">
            <button type="button" onClick={onClose} className="admin-btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="admin-btn-primary">{saving ? 'Saving...' : 'Save Payment'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

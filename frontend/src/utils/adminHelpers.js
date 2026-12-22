import { resortInfo } from '../data/resortInfo';

export function formatDDMMYYYY(dateStr) {
  if (!dateStr) return '-';
  const clean = String(dateStr).slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    const [y, m, d] = clean.split('-');
    return `${d}/${m}/${y}`;
  }
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(dt);
}

export function formatDateTimeIST(dateStr) {
  if (!dateStr) return '-';
  const dt = new Date(dateStr);
  if (Number.isNaN(dt.getTime())) return String(dateStr);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  }).format(dt);
}

export function getTodayIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

export function getTomorrowIST() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + 86400000));
}

export function formatINR(amount) {
  const num = Number(amount) || 0;
  return `₹${num.toLocaleString('en-IN')}`;
}

export const BOOKING_STATUS_META = {
  pending: { label: 'Pending', bg: '#fff8e1', color: '#a15c00', border: '#ffe082' },
  confirmed: { label: 'Confirmed', bg: '#e8f5e9', color: '#1b5e20', border: '#a5d6a7' },
  checked_in: { label: 'Checked In', bg: '#e3f2fd', color: '#0d47a1', border: '#90caf9' },
  checked_out: { label: 'Checked Out', bg: '#f3e5f5', color: '#4a148c', border: '#ce93d8' },
  cancelled: { label: 'Cancelled', bg: '#ffebee', color: '#b71c1c', border: '#ef9a9a' }
};

export const PAYMENT_STATUS_META = {
  unpaid: { label: 'Unpaid', bg: '#f5f5f5', color: '#616161' },
  partially_paid: { label: 'Partially Paid', bg: '#fff3e0', color: '#e65100' },
  paid: { label: 'Paid', bg: '#e8f5e9', color: '#1b5e20' }
};

export const PAYMENT_METHOD_LABELS = {
  cash: 'Cash',
  upi: 'UPI',
  bank_transfer: 'Bank Transfer'
};

export const ENQUIRY_STATUS_META = {
  new: { label: 'New', bg: '#e3f2fd', color: '#1565c0' },
  contacted: { label: 'Contacted', bg: '#fff8e1', color: '#e65100' },
  resolved: { label: 'Resolved', bg: '#e8f5e9', color: '#1b5e20' }
};

export function buildWhatsAppLink(booking, type = 'stay', mode = 'confirm', settings = resortInfo) {
  const digits = String(booking.phone || '').replace(/\D/g, '');
  const waDigits = digits.length === 10 ? `91${digits}` : digits;
  const ref = booking.booking_reference || (type === 'stay' ? `ANR-S${booking.id}` : `ANR-E${booking.id}`);
  const total = Number(booking.quoted_amount) || 0;
  const advance = Number(booking.advance_paid) || 0;
  const balance = Math.max(0, total - advance);

  let paymentBlock = '';
  if (total > 0) {
    paymentBlock = `Total Amount: ${formatINR(total)}\n`;
    if (advance > 0) {
      paymentBlock += `Advance Paid: ${formatINR(advance)}\nRemaining Balance: ${formatINR(balance)}\n`;
    }
  }

  const details = type === 'stay'
    ? `Room/Cottage: ${booking.room_name || 'Cottage'}\nCheck-in: ${formatDDMMYYYY(booking.check_in || booking.date)} (${settings.checkIn})\nCheck-out: ${formatDDMMYYYY(booking.check_out)} (${settings.checkOut})\nGuests: ${booking.guests}\n`
    : `Event: ${booking.event_type}\nDate: ${formatDDMMYYYY(booking.event_date)}\nGuests: ${booking.expected_guests || '-'}\n`;

  const text = mode === 'confirm'
    ? `Namaste ${booking.name},\nYour booking at *${settings.name}* is *CONFIRMED*.\n\nBooking Ref: ${ref}\n${details}${paymentBlock}\nAddress: ${settings.address}\nDirections: ${settings.mapDirectionsUrl || resortInfo.mapDirectionsUrl}\n\nWe look forward to hosting you!`
    : `Namaste ${booking.name},\nThank you for contacting *${settings.name}* (Ref: ${ref}).\n\n${details}${paymentBlock}\nPlease reply if you have any questions or would like to confirm your stay.`;

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadBookingReceipt(booking, paymentHistory = [], settings = resortInfo) {
  const ref = booking.booking_reference || `ANR-S${booking.id}`;
  const total = Number(booking.quoted_amount) || 0;
  const advance = Number(booking.advance_paid) || 0;
  const balance = Math.max(0, total - advance);
  const statusLabel = (BOOKING_STATUS_META[booking.status] || BOOKING_STATUS_META.pending).label;
  const payLabel = (PAYMENT_STATUS_META[booking.payment_status] || PAYMENT_STATUS_META.unpaid).label;

  const paymentRowsHtml = paymentHistory.length > 0
    ? paymentHistory.map((p) => `
        <tr>
          <td>${escapeHtml(formatDDMMYYYY(p.payment_date))}</td>
          <td>${escapeHtml(PAYMENT_METHOD_LABELS[p.payment_method] || p.payment_method)}</td>
          <td>${escapeHtml(p.reference_note || '-')}</td>
          <td style="text-align:right;">${escapeHtml(formatINR(p.amount))}</td>
        </tr>
      `).join('')
    : '<tr><td colspan="4" style="text-align:center;color:#666;">No individual payment transactions recorded yet.</td></tr>';

  const html = `<!doctype html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>Receipt-${escapeHtml(ref)}</title>
  <style>
    body { font-family: Arial, sans-serif; color: #173d2b; padding: 28px; max-width: 720px; margin: 0 auto; }
    .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #173d2b; padding-bottom: 14px; margin-bottom: 18px; }
    h1 { margin: 0; font-size: 22px; }
    .sub { font-size: 12px; color: #555; margin-top: 4px; line-height: 1.5; }
    .ref { text-align: right; }
    .badge { display: inline-block; margin-top: 4px; background: #e8f5e9; color: #1b5e20; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; }
    th, td { border: 1px solid #dcdcdc; padding: 9px 11px; font-size: 13px; text-align: left; }
    th { background: #f6f8f6; }
    .totals { background: #faf7f2; }
    .note { font-size: 12px; color: #555; border-top: 1px solid #ddd; padding-top: 12px; line-height: 1.5; }
    .actions { margin-top: 16px; }
    .btn { background: #173d2b; color: #fff; border: none; padding: 10px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; }
    @media print { .actions { display: none; } }
  </style>
</head>
<body>
  <div class="head">
    <div>
      <h1>${escapeHtml(settings.name)}</h1>
      <div class="sub">${escapeHtml(settings.address)}<br/>Phone: ${escapeHtml(settings.phone)} | Email: ${escapeHtml(settings.email)}</div>
    </div>
    <div class="ref">
      <div style="font-size:15px;font-weight:bold;">BOOKING RECEIPT</div>
      <div style="font-size:14px;color:#b8860b;font-weight:bold;">${escapeHtml(ref)}</div>
      <span class="badge">${escapeHtml(statusLabel)} · ${escapeHtml(payLabel)}</span>
    </div>
  </div>

  <table>
    <tr><th style="width:32%;">Guest Name</th><td>${escapeHtml(booking.name)}</td></tr>
    <tr><th>Phone / WhatsApp</th><td>${escapeHtml(booking.phone || '-')}</td></tr>
    ${booking.email ? `<tr><th>Email</th><td>${escapeHtml(booking.email)}</td></tr>` : ''}
    <tr><th>Cottage / Room</th><td>${escapeHtml(booking.room_name || '-')}</td></tr>
    <tr><th>Check-in</th><td>${escapeHtml(formatDDMMYYYY(booking.check_in || booking.date))} (${escapeHtml(settings.checkIn)})</td></tr>
    <tr><th>Check-out</th><td>${escapeHtml(formatDDMMYYYY(booking.check_out))} (${escapeHtml(settings.checkOut)})</td></tr>
    <tr><th>Guests</th><td>${escapeHtml(booking.guests)}</td></tr>
    ${booking.message ? `<tr><th>Special Requests</th><td>${escapeHtml(booking.message)}</td></tr>` : ''}
  </table>

  <h3 style="margin:0 0 8px;font-size:14px;">Payment Summary (INR)</h3>
  <table>
    <tr class="totals"><th>Total Booking Amount</th><td><strong>${escapeHtml(formatINR(total))}</strong></td></tr>
    <tr class="totals"><th>Total Paid / Advance</th><td>${escapeHtml(formatINR(advance))}</td></tr>
    <tr class="totals"><th>Remaining Balance</th><td><strong>${escapeHtml(formatINR(balance))}</strong></td></tr>
  </table>

  <h3 style="margin:0 0 8px;font-size:14px;">Payment History</h3>
  <table>
    <thead>
      <tr><th>Date</th><th>Method</th><th>Reference / Note</th><th style="text-align:right;">Amount</th></tr>
    </thead>
    <tbody>${paymentRowsHtml}</tbody>
  </table>

  <div class="note">
    <strong>Policies:</strong> ${escapeHtml(settings.bookingPolicy || '')}<br/>
    Generated on ${escapeHtml(formatDateTimeIST(new Date().toISOString()))} (IST)
  </div>

  <div class="actions">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Receipt-${ref}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

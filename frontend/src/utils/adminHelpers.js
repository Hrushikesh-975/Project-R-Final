import { resortInfo } from '../data/resortInfo';

export const PAYMENT_LABELS = {
  unpaid: 'Unpaid',
  advance_paid: 'Advance Paid',
  paid: 'Fully Paid'
};

export function buildWhatsAppLink(booking, type, mode = 'confirm') {
  const digits = String(booking.phone || '').replace(/\D/g, '');
  const waDigits = digits.length === 10 ? `91${digits}` : digits;
  const ref = booking.booking_reference || (type === 'stay' ? `ANR-S${booking.id}` : `ANR-E${booking.id}`);
  const total = Number(booking.quoted_amount) || 0;
  const advance = Number(booking.advance_paid) || 0;
  const balance = Math.max(0, total - advance);

  let paymentBlock = '';
  if (total > 0) {
    paymentBlock = `Total Amount: ₹${total.toLocaleString('en-IN')}\n`;
    if (advance > 0) {
      paymentBlock += `Advance Received: ₹${advance.toLocaleString('en-IN')}\nBalance Due: ₹${balance.toLocaleString('en-IN')}\n`;
    }
  }

  const details = type === 'stay'
    ? `Stay: ${booking.room_name || 'Cottage'}\nCheck-in: ${booking.check_in || booking.date} (${resortInfo.checkIn})\nCheck-out: ${booking.check_out || '-'} (${resortInfo.checkOut})\nGuests: ${booking.guests}\n`
    : `Event: ${booking.event_type}\nDate: ${booking.event_date}\nExpected Guests: ${booking.expected_guests || '-'}\n`;

  const text = mode === 'confirm'
    ? `Namaste ${booking.name},\nYour booking at *${resortInfo.name}* is *CONFIRMED*.\n\nRef ID: ${ref}\n${details}${paymentBlock}\nAddress: ${resortInfo.address}\nDirections: ${resortInfo.mapDirectionsUrl}\n\nWe look forward to hosting you!`
    : `Namaste ${booking.name},\nThank you for your enquiry at *${resortInfo.name}* (Ref: ${ref}).\n\n${details}${paymentBlock}\nPlease let us know if you would like to confirm availability or need any details.`;

  return `https://wa.me/${waDigits}?text=${encodeURIComponent(text)}`;
}

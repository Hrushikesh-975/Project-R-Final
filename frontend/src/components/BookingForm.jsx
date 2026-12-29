import { useEffect, useState } from 'react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { checkPublicAvailability, createStayBooking } from '../services/api';
import PhoneInput from './PhoneInput';

function getTodayStr() {
  return new Date().toISOString().split('T')[0];
}
function getTomorrowStr() {
  return new Date(Date.now() + 86400000).toISOString().split('T')[0];
}

function isValidIndianPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits) || /^91[6-9]\d{9}$/.test(digits);
}

function isValidEmail(value) {
  if (!value) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());
}

export default function BookingForm({ initialRoom = '', onSuccess, embedded = false }) {
  const { rooms: roomsData, settings: resortInfo } = useSiteConfig();
  const [todayStr] = useState(getTodayStr);
  const [tomorrowStr, setTomorrowStr] = useState(getTomorrowStr);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [checkIn, setCheckIn] = useState(todayStr);
  const [checkOut, setCheckOut] = useState(tomorrowStr);
  const [guests, setGuests] = useState('2');
  const [selectedRoom, setSelectedRoom] = useState(initialRoom || (roomsData[0]?.name || 'Garden View Cottage'));
  const [message, setMessage] = useState('');
  const [availabilityMap, setAvailabilityMap] = useState({});

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  useEffect(() => {
    if (initialRoom) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedRoom(initialRoom);
    }
  }, [initialRoom]);

  useEffect(() => {
    let active = true;
    if (checkIn && checkOut && checkOut > checkIn) {
      checkPublicAvailability(checkIn, checkOut)
        .then((res) => {
          if (!active || !Array.isArray(res.rooms)) return;
          const nextMap = {};
          res.rooms.forEach((r) => { nextMap[r.name] = r; });
          setAvailabilityMap(nextMap);
        })
        .catch(() => {});
    }
    return () => { active = false; };
  }, [checkIn, checkOut]);

  const handleCheckInChange = (e) => {
    const val = e.target.value;
    setCheckIn(val);
    if (val && val >= checkOut) {
      const nextDay = new Date(new Date(val).getTime() + 86400000).toISOString().split('T')[0];
      setCheckOut(nextDay);
      setTomorrowStr(nextDay);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg('');

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (!isValidIndianPhone(trimmedPhone)) {
      setErrorMsg('Please enter a valid 10-digit Indian WhatsApp/mobile number.');
      return;
    }
    if (!isValidEmail(trimmedEmail)) {
      setErrorMsg('Please enter a valid email address or leave it blank.');
      return;
    }
    if (!checkIn || checkIn < todayStr) {
      setErrorMsg('Check-in date cannot be in the past.');
      return;
    }
    if (!checkOut || checkOut <= checkIn) {
      setErrorMsg('Check-out date must be after the check-in date.');
      return;
    }
    const guestCount = parseInt(guests, 10);
    if (Number.isNaN(guestCount) || guestCount < 1) {
      setErrorMsg('Please select a valid number of guests.');
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        name: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
        checkIn,
        checkOut,
        date: checkIn,
        guests: String(guestCount),
        roomName: selectedRoom,
        message: trimmedMessage
      };

      const result = await createStayBooking(payload);

      const waText = encodeURIComponent(
        `Hello ${resortInfo.name}!\n` +
        `I would like to make a stay enquiry:\n\n` +
        `Booking Ref: ${result.bookingReference || 'Pending'}\n` +
        `Name: ${trimmedName}\n` +
        `Phone: +91 ${trimmedPhone}\n` +
        `Accommodation: ${selectedRoom}\n` +
        `Check-in: ${checkIn}\n` +
        `Check-out: ${checkOut}\n` +
        `Guests: ${guestCount}\n` +
        (trimmedMessage ? `Special Request: ${trimmedMessage}\n` : '') +
        `\nPlease confirm availability and next steps.`
      );

      const successData = {
        reference: result.bookingReference,
        name: trimmedName,
        room: selectedRoom,
        checkIn,
        checkOut,
        guests: String(guestCount),
        phone: trimmedPhone,
        email: trimmedEmail,
        message: trimmedMessage,
        whatsappUrl: `https://wa.me/${resortInfo.whatsappNumber}?text=${waText}`
      };

      setBookingSuccess(successData);
      if (onSuccess) onSuccess(successData);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit enquiry. Please check your connection and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setBookingSuccess(null);
    setName('');
    setPhone('');
    setEmail('');
    setCheckIn(todayStr);
    setCheckOut(tomorrowStr);
    setGuests('2');
    setMessage('');
    setErrorMsg('');
  };

  if (bookingSuccess) {
    return (
      <div
        className="booking-success-box"
        style={embedded
          ? { background: 'var(--cream)', padding: '24px', borderRadius: '20px', border: '1px solid var(--border)', textAlign: 'center' }
          : { background: '#fff', padding: '30px', borderRadius: '24px', border: '2px solid var(--forest)', textAlign: 'center' }}
      >
        <div style={{ width: '60px', height: '60px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--forest)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 15px' }} aria-hidden="true">✓</div>
        <h3 style={{ color: 'var(--forest)', fontSize: '1.5rem', marginBottom: '8px' }}>Enquiry Received</h3>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '10px' }}>
          Thank you, <strong>{bookingSuccess.name}</strong>. Your stay enquiry has been saved.
        </p>
        <p style={{ background: '#fff8e1', color: '#6b4f00', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '15px' }}>
          This is an <strong>enquiry only</strong>. Availability is confirmed by the resort team.
        </p>

        <div style={{ background: 'var(--cream)', padding: '15px', borderRadius: '15px', margin: '15px 0', textAlign: 'left', fontSize: '0.9rem' }}>
          <p style={{ margin: '4px 0' }}><strong>Reference:</strong> <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{bookingSuccess.reference}</span></p>
          <p style={{ margin: '4px 0' }}><strong>Accommodation:</strong> {bookingSuccess.room}</p>
          <p style={{ margin: '4px 0' }}><strong>Check-in:</strong> {bookingSuccess.checkIn}</p>
          <p style={{ margin: '4px 0' }}><strong>Check-out:</strong> {bookingSuccess.checkOut}</p>
          <p style={{ margin: '4px 0' }}><strong>Guests:</strong> {bookingSuccess.guests}</p>
          {bookingSuccess.message && <p style={{ margin: '4px 0' }}><strong>Request:</strong> {bookingSuccess.message}</p>}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <a
            href={bookingSuccess.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-hover"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: '#25D366', color: '#fff', padding: '14px 25px', borderRadius: '50px', fontWeight: 700, textDecoration: 'none' }}
          >
            Continue on WhatsApp
          </a>
          <button
            type="button"
            onClick={handleReset}
            style={{ background: 'transparent', border: 'none', color: 'var(--muted)', fontSize: '0.9rem', textDecoration: 'underline', cursor: 'pointer', marginTop: '5px' }}
          >
            Submit another enquiry
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="contact-form"
      onSubmit={handleSubmit}
      noValidate
      style={embedded
        ? { background: 'transparent', padding: 0, borderRadius: 0, boxShadow: 'none' }
        : { background: '#fff', padding: '30px', borderRadius: '24px', boxShadow: '0 10px 30px rgba(0,0,0,0.05)' }}
    >
      {errorMsg && (
        <div role="alert" style={{ background: '#ffebee', color: '#c62828', padding: '10px 15px', borderRadius: '10px', fontSize: '0.9rem', marginBottom: '1.25rem', borderLeft: '4px solid #c62828' }}>
          {errorMsg}
        </div>
      )}

      <p style={{ fontSize: '0.85rem', color: 'var(--muted)', marginBottom: '1rem' }}>
        Submit an enquiry to check availability. Our team will confirm your booking directly.
      </p>

      <div className="field" style={{ marginBottom: '1rem' }}>
        <label htmlFor="stay-name">Full Name <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
        <input id="stay-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya Deshmukh" autoComplete="name" required maxLength={120} />
      </div>

      <div className="row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '1rem' }}>
        <div className="field">
          <label htmlFor="stay-phone">WhatsApp / Mobile <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
          <PhoneInput id="stay-phone" value={phone} onChange={setPhone} required />
        </div>
        <div className="field">
          <label htmlFor="stay-email">Email (optional)</label>
          <input id="stay-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
        </div>
      </div>

      <div className="row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '1rem' }}>
        <div className="field">
          <label htmlFor="stay-checkin">Check-in Date <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
          <input id="stay-checkin" type="date" value={checkIn} min={todayStr} onChange={handleCheckInChange} required />
        </div>
        <div className="field">
          <label htmlFor="stay-checkout">Check-out Date <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
          <input id="stay-checkout" type="date" value={checkOut} min={checkIn || todayStr} onChange={(e) => setCheckOut(e.target.value)} required />
        </div>
      </div>

      <div className="row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '1rem' }}>
        <div className="field">
          <label htmlFor="stay-guests">Guests <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
          <select id="stay-guests" value={guests} onChange={(e) => setGuests(e.target.value)}>
            <option value="1">1 Guest</option>
            <option value="2">2 Guests</option>
            <option value="3">3 Guests</option>
            <option value="4">4 Guests</option>
            <option value="5">5 Guests</option>
            <option value="6">6+ Guests (group)</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="stay-room">Accommodation <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
          <select id="stay-room" value={selectedRoom} onChange={(e) => setSelectedRoom(e.target.value)}>
            {roomsData.map((rm) => {
              const avail = availabilityMap[rm.name];
              let statusTag = '';
              if (avail && !avail.available) {
                statusTag = ' (Fully booked for dates)';
              } else if (avail && Number(avail.totalRooms) > 1 && avail.roomsLeft > 0) {
                statusTag = ` (${avail.roomsLeft} of ${avail.totalRooms} rooms left)`;
              }
              return (
                <option key={rm.id} value={rm.name} disabled={avail && !avail.available}>
                  {rm.name} ({rm.currency}{rm.price}/night){statusTag}
                </option>
              );
            })}
            <option value="General Stay Enquiry">General Stay Enquiry</option>
          </select>
          {availabilityMap[selectedRoom] && !availabilityMap[selectedRoom].available && (
            <div style={{ fontSize: '0.78rem', color: '#c62828', marginTop: '4px' }}>
              {availabilityMap[selectedRoom].reason}
            </div>
          )}
        </div>
      </div>

      <div className="field" style={{ marginBottom: '1.25rem' }}>
        <label htmlFor="stay-message">Special Requests (optional)</label>
        <textarea id="stay-message" value={message} onChange={(e) => setMessage(e.target.value)} rows="3" maxLength={1000} placeholder="Food preferences, extra bedding, arrival time, etc." />
      </div>

      <button
        type="submit"
        disabled={isLoading}
        className="submit-btn btn-hover"
        style={{ width: '100%', opacity: isLoading ? 0.7 : 1, cursor: isLoading ? 'not-allowed' : 'pointer' }}
      >
        {isLoading ? 'Submitting enquiry…' : 'Submit Enquiry'}
      </button>
    </form>
  );
}

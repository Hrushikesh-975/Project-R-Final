import { useState } from 'react';
import { eventsData } from '../data/eventsData';
import { useSiteConfig } from '../context/SiteConfigContext';
import { createEventBooking } from '../services/api';
import PhoneInput from '../components/PhoneInput';
import BookingForm from '../components/BookingForm';

function isValidIndianPhone(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(digits) || /^91[6-9]\d{9}$/.test(digits);
}

function isValidEmail(value) {
  if (!value) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());
}

export default function BookEvent() {
  const { settings: resortInfo } = useSiteConfig();
  const todayStr = new Date().toISOString().split('T')[0];

  const [enquiryMode, setEnquiryMode] = useState('event'); // 'event' | 'stay'
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [eventType, setEventType] = useState('Destination Wedding');
  const [eventDate, setEventDate] = useState(todayStr);
  const [expectedGuests, setExpectedGuests] = useState('50-100');
  const [accommodationReq, setAccommodationReq] = useState('yes');
  const [foodReq, setFoodReq] = useState('yes');
  const [decorationReq, setDecorationReq] = useState('no');
  const [message, setMessage] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setErrorMsg('');

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();
    const trimmedEmail = email.trim();
    const trimmedMessage = message.trim();

    if (trimmedName.length < 2) return setErrorMsg('Please enter your full name.');
    if (!isValidIndianPhone(trimmedPhone)) return setErrorMsg('Please enter a valid 10-digit Indian WhatsApp/mobile number.');
    if (!isValidEmail(trimmedEmail)) return setErrorMsg('Please enter a valid email address or leave it blank.');
    if (!eventDate || eventDate < todayStr) return setErrorMsg('Please select a valid upcoming event date.');

    setIsLoading(true);
    try {
      const payload = {
        name: trimmedName,
        phone: trimmedPhone,
        email: trimmedEmail,
        eventType,
        date: eventDate,
        expectedGuests,
        accommodationReq,
        foodReq,
        decorationReq,
        message: trimmedMessage
      };

      const result = await createEventBooking(payload);
      const waText = encodeURIComponent(
        `Hello ${resortInfo.name}!\n` +
        `I would like to enquire about an event/package:\n\n` +
        `Event Ref: ${result.bookingReference || 'Pending'}\n` +
        `Name: ${trimmedName}\n` +
        `Phone: +91 ${trimmedPhone}\n` +
        `Occasion: ${eventType}\n` +
        `Preferred Date: ${eventDate}\n` +
        `Expected Guests: ${expectedGuests}\n` +
        `Accommodation: ${accommodationReq}\n` +
        `Food/Catering: ${foodReq}\n` +
        `Decoration: ${decorationReq}\n` +
        (trimmedMessage ? `Notes: ${trimmedMessage}\n` : '') +
        `\nPlease share availability, packages, and next steps.`
      );

      setBookingSuccess({
        reference: result.bookingReference,
        name: trimmedName,
        eventType,
        eventDate,
        expectedGuests,
        whatsappUrl: `https://wa.me/${resortInfo.whatsappNumber}?text=${waText}`
      });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to submit event enquiry. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setBookingSuccess(null);
    setName('');
    setPhone('');
    setEmail('');
    setEventType('Destination Wedding');
    setEventDate(todayStr);
    setExpectedGuests('50-100');
    setAccommodationReq('yes');
    setFoodReq('yes');
    setDecorationReq('no');
    setMessage('');
    setErrorMsg('');
  };

  return (
    <main style={{ paddingTop: '80px' }}>
      <section className="section-padding" style={{ background: 'var(--cream)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '3rem' }}>
            <p className="section-tag fade-up">Celebrations &amp; Packages</p>
            <h1 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>
              Events at Ajara Nisarga Resort
            </h1>
            <p className="section-desc fade-up" style={{ color: 'var(--muted)', maxWidth: '700px' }}>
              Host destination weddings, birthdays, anniversaries, corporate retreats, and one-day picnics surrounded by nature. Submit an enquiry and our team will contact you to confirm details and availability.
            </p>
          </div>

          <div className="card-grid cols-2" style={{ gap: '2rem', marginBottom: '3rem' }}>
            {eventsData.map((evt) => (
              <article key={evt.id} className="exp-card">
                <div className="img-wrap" style={{ height: '220px' }}>
                  <img src={evt.image} alt={evt.title} loading="lazy" />
                </div>
                <div className="content">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '10px' }}>
                    <span style={{ background: 'var(--gold)', color: 'var(--forest-dark)', padding: '3px 12px', borderRadius: '50px', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>{evt.tag}</span>
                    <span style={{ color: 'var(--forest)', fontWeight: 700, fontSize: '0.85rem' }}>{evt.priceText}</span>
                  </div>
                  <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.3rem', color: 'var(--forest)', marginBottom: '8px' }}>{evt.title}</h2>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: '1.6', marginBottom: '12px' }}>{evt.description}</p>
                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    {evt.highlights.map((h) => (
                      <li key={h} style={{ background: 'var(--cream)', border: '1px solid var(--border)', padding: '3px 10px', borderRadius: '50px', fontSize: '0.75rem', color: 'var(--forest-dark)' }}>✦ {h}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>

          <div className="booking-hub">
            <div className="booking-hub-head">
              <span className="section-tag">Plan Your Visit</span>
              <h2>{enquiryMode === 'event' ? 'Request an Event Quote' : 'Send a Stay Enquiry'}</h2>
              <p>
                {enquiryMode === 'event'
                  ? 'Share your event details below. This is an enquiry form; our team will confirm availability, pricing, and arrangements with you.'
                  : 'Looking for a cottage stay? Share your dates and preferred accommodation here and our team will confirm availability with you.'}
              </p>
              <div className="booking-hub-tabs" role="tablist" aria-label="Enquiry type">
                <button
                  type="button"
                  role="tab"
                  aria-selected={enquiryMode === 'event'}
                  className={`booking-hub-tab ${enquiryMode === 'event' ? 'active' : ''}`}
                  onClick={() => setEnquiryMode('event')}
                >
                  Event Enquiry
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={enquiryMode === 'stay'}
                  className={`booking-hub-tab ${enquiryMode === 'stay' ? 'active' : ''}`}
                  onClick={() => setEnquiryMode('stay')}
                >
                  Stay Enquiry
                </button>
              </div>
            </div>

            {enquiryMode === 'stay' ? (
              <div className="booking-hub-panel">
                <BookingForm embedded />
              </div>
            ) : bookingSuccess ? (
              <div className="booking-success-box" style={{ background: 'var(--cream)', padding: '30px', borderRadius: '20px', border: '1px solid var(--border)', textAlign: 'center' }}>
                <div style={{ width: '60px', height: '60px', background: 'rgba(46, 125, 50, 0.1)', color: 'var(--forest)', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', margin: '0 auto 15px' }} aria-hidden="true">✓</div>
                <h3 style={{ color: 'var(--forest)', fontSize: '1.5rem', marginBottom: '8px' }}>Event Enquiry Submitted</h3>
                <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginBottom: '10px' }}>Thank you, <strong>{bookingSuccess.name}</strong>. Your enquiry has been registered.</p>
                <p style={{ background: '#fff8e1', color: '#6b4f00', padding: '10px 12px', borderRadius: '10px', fontSize: '0.85rem', marginBottom: '15px' }}>Our team must confirm availability and event details before anything is finalized.</p>
                <div style={{ background: '#fff', padding: '15px', borderRadius: '15px', margin: '15px 0', textAlign: 'left', fontSize: '0.9rem', border: '1px solid var(--border)' }}>
                  <p style={{ margin: '4px 0' }}><strong>Reference:</strong> <span style={{ color: 'var(--gold)', fontWeight: 700 }}>{bookingSuccess.reference}</span></p>
                  <p style={{ margin: '4px 0' }}><strong>Occasion:</strong> {bookingSuccess.eventType}</p>
                  <p style={{ margin: '4px 0' }}><strong>Date:</strong> {bookingSuccess.eventDate}</p>
                  <p style={{ margin: '4px 0' }}><strong>Expected guests:</strong> {bookingSuccess.expectedGuests}</p>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '20px' }}>
                  <a href={bookingSuccess.whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-hover" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', background: '#25D366', color: '#fff', padding: '14px 25px', borderRadius: '50px', fontWeight: 700, textDecoration: 'none' }}>Continue on WhatsApp</a>
                  <button type="button" onClick={handleReset} style={{ background: 'transparent', border: 'none', color: 'var(--muted)', fontSize: '0.9rem', textDecoration: 'underline', cursor: 'pointer' }}>Submit another enquiry</button>
                </div>
              </div>
            ) : (
              <form id="eventForm" className="contact-form booking-hub-form" onSubmit={handleSubmit} noValidate>
                {errorMsg && (
                  <div role="alert" style={{ background: '#ffebee', color: '#c62828', padding: '10px 15px', borderRadius: '10px', fontSize: '0.9rem', marginBottom: '1.25rem', borderLeft: '4px solid #c62828' }}>
                    {errorMsg}
                  </div>
                )}

                <div className="row" style={{ marginBottom: '1rem' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-name">Full Name <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
                    <input id="event-name" type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Rahul Patil" autoComplete="name" required maxLength={120} />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-phone">WhatsApp / Mobile <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
                    <PhoneInput id="event-phone" value={phone} onChange={setPhone} required />
                  </div>
                </div>

                <div className="row" style={{ marginBottom: '1rem' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-email">Email (optional)</label>
                    <input id="event-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-type">Occasion / Event Type <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
                    <select id="event-type" value={eventType} onChange={(e) => setEventType(e.target.value)}>
                      <option value="Destination Wedding">Destination Wedding</option>
                      <option value="Birthday Celebration">Birthday Celebration</option>
                      <option value="Anniversary">Anniversary</option>
                      <option value="Corporate Retreat">Corporate Retreat</option>
                      <option value="One-Day Picnic">One-Day Picnic / Outing</option>
                      <option value="Other Celebration">Other Celebration</option>
                    </select>
                  </div>
                </div>

                <div className="row" style={{ marginBottom: '1rem' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-date">Preferred Event Date <span aria-hidden="true" style={{ color: 'red' }}>*</span></label>
                    <input id="event-date" type="date" value={eventDate} min={todayStr} onChange={(e) => setEventDate(e.target.value)} required />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-guests">Expected Guests</label>
                    <select id="event-guests" value={expectedGuests} onChange={(e) => setExpectedGuests(e.target.value)}>
                      <option value="Under 25">Under 25</option>
                      <option value="25-50">25 - 50</option>
                      <option value="50-100">50 - 100</option>
                      <option value="100-250">100 - 250</option>
                      <option value="250+">250+</option>
                    </select>
                  </div>
                </div>

                <div className="row" style={{ marginBottom: '1rem' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-accommodation">Accommodation Required?</label>
                    <select id="event-accommodation" value={accommodationReq} onChange={(e) => setAccommodationReq(e.target.value)}>
                      <option value="yes">Yes</option>
                      <option value="no">No</option>
                      <option value="not-sure">Not sure yet</option>
                    </select>
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="event-food">Food / Catering Preferences</label>
                    <select id="event-food" value={foodReq} onChange={(e) => setFoodReq(e.target.value)}>
                      <option value="yes">Yes, need catering/food</option>
                      <option value="no">No</option>
                      <option value="discuss">Would like to discuss</option>
                    </select>
                  </div>
                </div>

                <div className="field" style={{ marginBottom: '1rem' }}>
                  <label htmlFor="event-decoration">Decoration Preferences</label>
                  <select id="event-decoration" value={decorationReq} onChange={(e) => setDecorationReq(e.target.value)}>
                    <option value="no">No decoration needed</option>
                    <option value="basic">Basic decoration</option>
                    <option value="custom">Custom decoration</option>
                    <option value="discuss">Would like to discuss</option>
                  </select>
                </div>

                <div className="field" style={{ marginBottom: '1.25rem' }}>
                  <label htmlFor="event-message">Special Requests / Notes</label>
                  <textarea id="event-message" value={message} onChange={(e) => setMessage(e.target.value)} rows="4" maxLength={1000} placeholder="Tell us about your event, timing, catering needs, decoration ideas, or any special requests..." />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="submit-btn btn-hover"
                  style={{ opacity: isLoading ? 0.7 : 1, cursor: isLoading ? 'not-allowed' : 'pointer' }}
                >
                  {isLoading ? 'Submitting enquiry…' : 'Submit Event Enquiry'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

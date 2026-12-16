/* Contact page */
import BookingForm from '../components/BookingForm';
import { resortInfo } from '../data/resortInfo';
import { MapPinIcon, PhoneIcon, ClockIcon } from '../components/Icons';

const faqs = [
  {
    q: 'Is online booking an instant confirmation?',
    a: 'No. Submitting the form sends a stay enquiry to the resort. Our team will contact you to confirm availability, pricing, and next steps.'
  },
  {
    q: 'What are the check-in and check-out timings?',
    a: `Check-in is at ${resortInfo.checkIn} and check-out is at ${resortInfo.checkOut}. Early check-in or late check-out is subject to availability.`
  },
  {
    q: 'How can I reach the resort quickly?',
    a: 'You can call or WhatsApp us directly using the contact details on this page. For directions, use the Google Maps button.'
  },
  {
    q: 'Do you host events and group outings?',
    a: 'Yes, we accept enquiries for destination weddings, birthdays, anniversaries, corporate retreats, and one-day picnics. Use the Event Booking page to share your requirements.'
  }
];

export default function Contact() {
  return (
    <main style={{ paddingTop: '80px' }}>
      <section id="contact" className="section-padding bg-section-fade">
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
            <p className="section-tag fade-up">Get In Touch</p>
            <h1 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>
              Contact &amp; Stay Enquiry
            </h1>
            <p className="section-desc fade-up" style={{ color: 'var(--muted)', maxWidth: '700px' }}>
              Send us your stay enquiry or reach out directly. We’ll help you with availability, cottage options, directions, and planning your visit to {resortInfo.name}.
            </p>
          </div>

          <div className="contact-grid fade-up" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 280px), 1fr))', gap: '2rem', alignItems: 'start' }}>
            <div>
              <h2 style={{ fontSize: '1.3rem', color: 'var(--forest)', marginBottom: '15px', fontFamily: "'Playfair Display', serif" }}>
                Send a Stay Enquiry
              </h2>
              <BookingForm />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <h2 style={{ fontSize: '1.3rem', color: 'var(--forest)', marginBottom: '5px', fontFamily: "'Playfair Display', serif" }}>
                Resort Information
              </h2>

              <div className="contact-info-item" style={{ display: 'flex', gap: '15px', alignItems: 'flex-start', background: '#fff', padding: '18px', borderRadius: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)' }}>
                <div className="ci-icon" aria-hidden="true"><MapPinIcon size={18} /></div>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--forest)', fontSize: '1rem' }}>Address</h3>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--muted)', lineHeight: '1.5' }}>{resortInfo.address}</p>
                  <a href={resortInfo.mapDirectionsUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gold)', fontSize: '0.85rem', fontWeight: 700, display: 'inline-block', marginTop: '6px' }}>
                    Get Directions →
                  </a>
                </div>
              </div>

              <div className="contact-info-item" style={{ display: 'flex', gap: '15px', alignItems: 'flex-start', background: '#fff', padding: '18px', borderRadius: '20px', boxShadow: '0 4px 15px rgba(0,0,0,0.03)' }}>
                <div className="ci-icon" aria-hidden="true"><PhoneIcon size={18} /></div>
                <div>
                  <h3 style={{ margin: 0, color: 'var(--forest)', fontSize: '1rem' }}>Phone, WhatsApp, Email &amp; Instagram</h3>
                  <p style={{ margin: '6px 0 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Phone: <a href={`tel:${resortInfo.phoneRaw}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.phone}</a>
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    WhatsApp: <a href={`https://wa.me/${resortInfo.whatsappNumber}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.phone}</a>
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Email: <a href={`mailto:${resortInfo.email}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.email}</a>
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Instagram: <a href={resortInfo.instagramUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.instagramHandle}</a>
                  </p>
                </div>
              </div>

              <div className="contact-info-item" style={{ display: 'flex', gap: '15px', alignItems: 'flex-start', background: 'var(--forest)', color: '#fff', padding: '18px', borderRadius: '20px' }}>
                <div className="ci-icon" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} aria-hidden="true"><ClockIcon size={18} style={{ color: '#fff' }} /></div>
                <div>
                  <h3 style={{ margin: 0, color: '#fff', fontSize: '1rem' }}>Check-in &amp; Check-out</h3>
                  <p style={{ margin: '6px 0 0 0', fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)' }}>Check-in: <strong>{resortInfo.checkIn}</strong></p>
                  <p style={{ margin: '2px 0 0 0', fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)' }}>Check-out: <strong>{resortInfo.checkOut}</strong></p>
                </div>
              </div>

              <div className="map-wrap" style={{ borderRadius: '20px', overflow: 'hidden', minHeight: '260px', border: '1px solid var(--border)' }}>
                <iframe
                  src={resortInfo.mapEmbedUrl}
                  width="100%"
                  height="100%"
                  style={{ border: 0, minHeight: '260px' }}
                  allowFullScreen=""
                  loading="lazy"
                  title="Ajara Nisarga Resort location on Google Maps"
                  referrerPolicy="no-referrer-when-downgrade"
                ></iframe>
              </div>
            </div>
          </div>

          <div style={{ marginTop: '3rem', maxWidth: '900px', marginInline: 'auto' }}>
            <div style={{ textAlign: 'center', marginBottom: '1.5rem' }}>
              <p className="section-tag">Helpful Information</p>
              <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem' }}>Frequently Asked Questions</h2>
            </div>
            <div style={{ display: 'grid', gap: '12px' }}>
              {faqs.map((item) => (
                <details key={item.q} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '14px', padding: '14px 16px' }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--forest)' }}>{item.q}</summary>
                  <p style={{ marginTop: '8px', color: 'var(--muted)', lineHeight: 1.6 }}>{item.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

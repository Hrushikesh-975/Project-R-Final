import { useState } from 'react';
import { Link } from 'react-router-dom';
import BookingModal from '../components/BookingModal';
import { useSiteConfig } from '../context/SiteConfigContext';
import { resolveMediaUrl } from '../services/api';
import { LeafIcon, HomeIcon, CalendarIcon, PhoneIcon, MapPinIcon, ClockIcon } from '../components/Icons';

const highlights = [
  { Icon: LeafIcon, title: 'Peaceful Setting', desc: 'Green surroundings, fresh air, and a calm village atmosphere.' },
  { Icon: HomeIcon, title: 'Comfortable Cottages', desc: 'Cozy options for couples, families, and small groups.' },
  { Icon: CalendarIcon, title: 'Activities & Events', desc: 'Pool, rain dance, campfire, and event enquiries for occasions.' },
  { Icon: PhoneIcon, title: 'Direct Support', desc: 'Quick help over phone or WhatsApp for enquiries and planning.' }
];

export default function Home() {
  const { settings: resortInfo, home, offers } = useSiteConfig();
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState('');

  const faqs = [
    { q: 'How do I book a stay?', a: 'Use the “Check Availability” button or the contact page to submit an enquiry. Our team will confirm availability and details with you directly.' },
    { q: 'Is the booking instantly confirmed online?', a: 'No. All submissions are enquiries. Availability and final confirmation are provided by the resort team.' },
    { q: 'What are the check-in and check-out timings?', a: `Check-in: ${resortInfo.checkIn}. Check-out: ${resortInfo.checkOut}.` },
    { q: 'Can I host events at the resort?', a: 'Yes. We accept enquiries for weddings, birthdays, anniversaries, corporate retreats, and one-day picnics through the Event Booking page.' }
  ];

  const openBooking = (roomName = '') => {
    setSelectedRoom(roomName);
    setBookingModalOpen(true);
  };

  return (
    <main>
      {/* HERO */}
      <section className="hero" id="home">
        <img
          src={resolveMediaUrl(home.heroBannerUrl)}
          alt={`${resortInfo.name} surrounded by greenery in ${resortInfo.locationShort}`}
          className="hero-bg"
          fetchPriority="high"
        />
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <div className="hero-leaf fade-up">
            <span className="text-gold tracking-wide uppercase text-xs">{resortInfo.tagline} · {resortInfo.locationShort}</span>
          </div>
          <h1 className="fade-up">
            {home.heroTitle}<br />
            <span className="subtitle text-gradient-gold">{home.heroSubtitle}</span>
          </h1>
          <p className="hero-desc fade-up">
            {home.heroDescription}
          </p>
          <div className="hero-btns fade-up">
            <button onClick={() => openBooking()} className="primary-btn btn-hover" style={{ border: 'none', cursor: 'pointer' }}>
              Check Availability
            </button>
            <Link to="/stay" className="outline-btn btn-hover">Explore Cottages</Link>
          </div>
        </div>
        <div className="scroll-indicator"><span>Scroll</span><div className="arrow">&#8964;</div></div>
      </section>

      {/* WELCOME / INTRO */}
      <section className="section-padding bg-section-fade">
        <div className="container">
          <div className="about-flex-container">
            <div className="fade-up" style={{ flex: '1 1 280px', width: '100%', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.08)' }}>
              <img
                src={resolveMediaUrl(home.welcomeImageUrl)}
                alt={`View of ${resortInfo.name} property`}
                loading="lazy"
                style={{ width: '100%', height: '100%', minHeight: '300px', objectFit: 'cover' }}
              />
            </div>

            <div className="about-text-wrap fade-up">
              <p className="section-tag">{home.welcomeTag}</p>
              <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif" }}>{home.welcomeTitle}</h2>
              <p className="about-text" style={{ margin: '0 0 0.75rem', maxWidth: 'none' }}>
                {home.welcomeDescription}
              </p>
              <p className="about-text" style={{ margin: 0, maxWidth: 'none' }}>
                Located at {resortInfo.address}. We welcome enquiries for stays and events; all bookings are confirmed by our team based on availability.
              </p>

              <div className="about-stats-grid">
                <div className="stat-item">
                  <strong>{home.propertySize}</strong>
                  <span>Green surroundings</span>
                </div>
                <div className="stat-item">
                  <strong>Ajara</strong>
                  <span>{resortInfo.locationShort}</span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button onClick={() => openBooking()} className="primary-btn btn-hover" style={{ border: 'none', cursor: 'pointer' }}>Check Availability</button>
                <Link to="/about" className="outline-btn btn-hover" style={{ color: 'var(--forest)', borderColor: 'var(--forest)' }}>Our Story</Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* WHY CHOOSE */}
      <section className="section-padding" style={{ background: 'var(--cream)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <p className="section-tag fade-up">Why Choose Us</p>
            <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>A Simple, Peaceful Resort Experience</h2>
            <p className="section-desc fade-up">Thoughtful hospitality, natural surroundings, and experiences designed for relaxation and togetherness.</p>
          </div>
          <div className="card-grid cols-4 fade-up">
            {highlights.map(({ Icon, title, desc }) => (
              <div key={title} className="icon-card">
                <div className="icon-circle" aria-hidden="true"><Icon size={22} /></div>
                <h3>{title}</h3>
                <p>{desc}</p>
              </div>
            ))}
          </div>

          {offers.length > 0 && (
            <div style={{ marginTop: '2.5rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                <p className="section-tag">Special Offers &amp; Packages</p>
                <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.5rem, 4vw, 2.2rem)' }}>Current Resort Deals</h2>
              </div>
              <div className="card-grid cols-3">
                {offers.map((offer) => (
                  <div key={offer.id} className="icon-card" style={{ textAlign: 'left', background: '#fff', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '10px' }}>
                    <div>
                      {offer.discount_text && (
                        <span style={{ display: 'inline-block', background: 'var(--gold)', color: 'var(--forest-dark)', fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: '50px', marginBottom: '8px' }}>
                          {offer.discount_text}
                        </span>
                      )}
                      <h3 style={{ fontSize: '1.05rem', color: 'var(--forest)', marginBottom: '6px' }}>{offer.title}</h3>
                      {offer.description && <p style={{ fontSize: '0.84rem', lineHeight: 1.55 }}>{offer.description}</p>}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: '8px', fontSize: '0.78rem' }}>
                      {offer.code && <span>Code: <strong>{offer.code}</strong></span>}
                      {offer.valid_until && <span style={{ color: 'var(--muted)' }}>Valid till {offer.valid_until}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* LOCATION & CONTACT */}
      <section id="location" className="section-padding" style={{ background: 'var(--cream)' }}>
        <div className="container">
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <p className="section-tag fade-up">Location &amp; Directions</p>
            <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>{`Visit ${resortInfo.name}`}</h2>
            <p className="section-desc fade-up">Find us near Parewadi &amp; Pethewadi, Ajara, Kolhapur, Maharashtra.</p>
          </div>
          <div className="contact-grid fade-up">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start', padding: '1.25rem' }}>
                <div className="icon-circle" style={{ margin: 0, flexShrink: 0 }} aria-hidden="true"><MapPinIcon size={20} /></div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ color: 'var(--forest)', marginBottom: '0.35rem' }}>Address</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55, marginBottom: '0.35rem' }}>{resortInfo.address}</p>
                  <a href={resortInfo.mapDirectionsUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.875rem' }}>Get Directions →</a>
                </div>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start', padding: '1.25rem' }}>
                <div className="icon-circle" style={{ margin: 0, flexShrink: 0 }} aria-hidden="true"><PhoneIcon size={20} /></div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ color: 'var(--forest)', marginBottom: '0.35rem' }}>Contact</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55, marginBottom: '0.25rem' }}>
                    Phone/WhatsApp: <a href={`tel:${resortInfo.phoneRaw}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.phone}</a>
                  </p>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55, marginBottom: '0.25rem' }}>
                    Email: <a href={`mailto:${resortInfo.email}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.email}</a>
                  </p>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.55 }}>
                    Instagram: <a href={resortInfo.instagramUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.instagramHandle}</a>
                  </p>
                </div>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start', padding: '1.25rem', background: 'var(--forest)', color: '#fff' }}>
                <div className="icon-circle" style={{ margin: 0, flexShrink: 0, background: 'rgba(255,255,255,0.2)', color: '#fff' }} aria-hidden="true"><ClockIcon size={20} style={{ color: '#fff' }} /></div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <h3 style={{ color: '#fff', marginBottom: '0.35rem' }}>Timings</h3>
                  <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)', lineHeight: 1.55, marginBottom: '0.2rem' }}>
                    Check-in: <strong>{resortInfo.checkIn}</strong>
                  </p>
                  <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)', lineHeight: 1.55 }}>
                    Check-out: <strong>{resortInfo.checkOut}</strong>
                  </p>
                </div>
              </div>

              <button onClick={() => openBooking()} className="primary-btn btn-hover" style={{ border: 'none', cursor: 'pointer', width: '100%' }}>Send a Stay Enquiry</button>
            </div>

            <div className="map-wrap" style={{ borderRadius: '20px', overflow: 'hidden', minHeight: '320px', border: '1px solid var(--border)' }}>
              <iframe
                src={resortInfo.mapEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: '320px' }}
                allowFullScreen=""
                loading="lazy"
                title="Ajara Nisarga Resort on Google Maps"
                referrerPolicy="no-referrer-when-downgrade"
              ></iframe>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="section-padding bg-section-fade">
        <div className="container" style={{ maxWidth: '900px' }}>
          <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
            <p className="section-tag fade-up">Frequently Asked Questions</p>
            <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>Plan Your Visit</h2>
          </div>
          <div style={{ display: 'grid', gap: '12px' }} className="fade-up">
            {faqs.map((item) => (
              <details key={item.q} style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '14px', padding: '14px 16px' }}>
                <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--forest)' }}>{item.q}</summary>
                <p style={{ marginTop: '8px', color: 'var(--muted)', lineHeight: 1.6 }}>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="section-padding bg-forest-gradient">
        <div className="container" style={{ textAlign: 'center' }}>
          <p className="section-tag fade-up">Ready to Plan?</p>
          <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--cream)' }}>Send a Stay or Event Enquiry</h2>
          <p className="section-desc fade-up" style={{ color: 'hsl(40 33% 97% / 0.8)', maxWidth: '650px' }}>
            Share your preferred dates and requirements. Our team will contact you to confirm availability and help you plan your visit.
          </p>
          <div className="hero-btns fade-up" style={{ marginTop: '1.25rem' }}>
            <button onClick={() => openBooking()} className="primary-btn btn-hover" style={{ border: 'none', cursor: 'pointer' }}>Check Availability</button>
            <Link to="/bookevent" className="outline-btn btn-hover" style={{ borderColor: 'hsl(40 33% 97% / 0.35)', color: 'var(--cream)' }}>Plan an Event</Link>
          </div>
        </div>
      </section>

      <BookingModal isOpen={bookingModalOpen} onClose={() => setBookingModalOpen(false)} selectedRoom={selectedRoom} />
    </main>
  );
}

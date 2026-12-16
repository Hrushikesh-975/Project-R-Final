import { useState } from 'react';
import { Link } from 'react-router-dom';
import { resortInfo } from '../data/resortInfo';
import BookingModal from '../components/BookingModal';

const highlights = [
  { icon: '🌿', title: 'Peaceful Setting', desc: 'Green surroundings, fresh air, and a calm village atmosphere.' },
  { icon: '🏡', title: 'Comfortable Cottages', desc: 'Cozy options for couples, families, and small groups.' },
  { icon: '🎉', title: 'Activities & Events', desc: 'Pool, rain dance, campfire, and event enquiries for occasions.' },
  { icon: '🤝', title: 'Direct Support', desc: 'Quick help over phone or WhatsApp for enquiries and planning.' }
];

const resortPhotos = [
  {
    src: '/resort-entrance.jpeg',
    alt: 'Palm-lined entrance gate of Ajara Nisarga Resort',
    title: 'Welcome Gate',
    caption: 'Palm-lined approach and resort entrance'
  },
  {
    src: '/resort-cottage-courtyard.jpeg',
    alt: 'Red laterite cottage veranda under green tree canopy at Ajara Nisarga Resort',
    title: 'Shaded Cottage Veranda',
    caption: 'Cool stone courtyard under lush trees'
  },
  {
    src: '/resort-garden-pathway.jpeg',
    alt: 'Garden pathway leading to cottages at Ajara Nisarga Resort',
    title: 'Garden Walkways',
    caption: 'Green landscaped paths to your stay'
  },
  {
    src: '/resort3.jpeg',
    alt: 'Swimming pool and sit-out veranda at Ajara Nisarga Resort',
    title: 'Poolside & Sit-Out',
    caption: 'Refreshing pool surrounded by greenery'
  }
];

const faqs = [
  { q: 'How do I book a stay?', a: 'Use the “Check Availability” button or the contact page to submit an enquiry. Our team will confirm availability and details with you directly.' },
  { q: 'Is the booking instantly confirmed online?', a: 'No. All submissions are enquiries. Availability and final confirmation are provided by the resort team.' },
  { q: 'What are the check-in and check-out timings?', a: `Check-in: ${resortInfo.checkIn}. Check-out: ${resortInfo.checkOut}.` },
  { q: 'Can I host events at the resort?', a: 'Yes. We accept enquiries for weddings, birthdays, anniversaries, corporate retreats, and one-day picnics through the Event Booking page.' }
];

function SectionHeading({ tag, title, desc }) {
  return (
    <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
      <p className="section-tag fade-up">{tag}</p>
      <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>{title}</h2>
      {desc && <p className="section-desc fade-up">{desc}</p>}
    </div>
  );
}

export default function Home() {
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [selectedRoom, setSelectedRoom] = useState('');

  const openBooking = (roomName = '') => {
    setSelectedRoom(roomName);
    setBookingModalOpen(true);
  };

  return (
    <main>
      {/* HERO */}
      <section className="hero" id="home">
        <img
          src="https://content3.jdmagicbox.com/v2/comp/kolhapur/a8/0231px231.x231.240506014916.f1a8/catalogue/ajara-nisarge-resort-pethewadi-kolhapur-home-stay-ER7B5Bd59a.jpg"
          alt="Ajara Nisarga Resort surrounded by greenery in Ajara, Kolhapur"
          className="hero-bg"
          fetchPriority="high"
        />
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <div className="hero-leaf fade-up">
            <span className="text-gold tracking-wide uppercase text-xs">{resortInfo.tagline} · Ajara, Kolhapur</span>
          </div>
          <h1 className="fade-up">
            Ajara Nisarga<br />
            <span className="subtitle text-gradient-gold">Resort</span>
          </h1>
          <p className="hero-desc fade-up">
            A peaceful nature retreat in Ajara, offering cozy cottages, refreshing activities, and warm hospitality.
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
            <div className="fade-up" style={{ flex: '1 1 340px', width: '100%', borderRadius: '24px', overflow: 'hidden', boxShadow: '0 20px 40px rgba(0,0,0,0.08)' }}>
              <img
                src="/resort3.jpeg"
                alt="View of Ajara Nisarga Resort property"
                loading="lazy"
                style={{ width: '100%', height: '100%', minHeight: '300px', objectFit: 'cover' }}
              />
            </div>

            <div className="about-text-wrap fade-up">
              <p className="section-tag">Welcome</p>
              <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif" }}>Your Nature Escape in Ajara</h2>
              <p className="about-text" style={{ margin: '0 0 0.75rem', maxWidth: 'none' }}>
                {resortInfo.name} offers a calm and refreshing getaway surrounded by greenery and village charm. Whether you are planning a family trip, a friends’ outing, or a peaceful weekend stay, our resort provides a comfortable base to relax and reconnect with nature.
              </p>
              <p className="about-text" style={{ margin: 0, maxWidth: 'none' }}>
                Located at {resortInfo.address}. We welcome enquiries for stays and events; all bookings are confirmed by our team based on availability.
              </p>

              <div className="about-stats-grid">
                <div className="stat-item">
                  <strong>4+ Acres</strong>
                  <span>Green surroundings</span>
                </div>
                <div className="stat-item">
                  <strong>Ajara</strong>
                  <span>Kolhapur, Maharashtra</span>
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
          <SectionHeading
            tag="Why Choose Us"
            title="A Simple, Peaceful Resort Experience"
            desc="Thoughtful hospitality, natural surroundings, and experiences designed for relaxation and togetherness."
          />
          <div className="card-grid cols-4 fade-up">
            {highlights.map((item) => (
              <div key={item.title} className="icon-card">
                <div className="icon-circle" aria-hidden="true">{item.icon}</div>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* RESORT GLIMPSES */}
      <section className="section-padding bg-section-fade">
        <div className="container">
          <SectionHeading
            tag="Around the Property"
            title="Glimpses of Ajara Nisarga Resort"
            desc="Take a look at our entrance, shaded laterite cottages, garden walkways, and poolside area."
          />
          <div className="card-grid cols-4 fade-up">
            {resortPhotos.map((photo) => (
              <Link key={photo.src} to="/gallery" className="exp-card" style={{ display: 'block' }}>
                <div className="img-wrap">
                  <img
                    src={photo.src}
                    alt={photo.alt}
                    loading="lazy"
                    style={{ objectPosition: 'center top' }}
                  />
                </div>
                <div className="content">
                  <h3 style={{ color: 'var(--forest)', marginBottom: '0.25rem' }}>{photo.title}</h3>
                  <p style={{ fontSize: '0.8rem' }}>{photo.caption}</p>
                </div>
              </Link>
            ))}
          </div>
          <div style={{ textAlign: 'center', marginTop: '2rem' }}>
            <Link to="/gallery" className="outline-btn btn-hover">View Full Gallery →</Link>
          </div>
        </div>
      </section>

      {/* LOCATION & CONTACT */}
      <section id="location" className="section-padding" style={{ background: 'var(--cream)' }}>
        <div className="container">
          <SectionHeading
            tag="Location & Directions"
            title={`Visit ${resortInfo.name}`}
            desc="Find us near Parewadi & Pethewadi, Ajara, Kolhapur, Maharashtra."
          />
          <div className="contact-grid fade-up">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                <div className="icon-circle" aria-hidden="true">📍</div>
                <div>
                  <h3 style={{ color: 'var(--forest)' }}>Address</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6 }}>{resortInfo.address}</p>
                  <a href={resortInfo.mapDirectionsUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--gold)', fontWeight: 700 }}>Get Directions →</a>
                </div>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start' }}>
                <div className="icon-circle" aria-hidden="true">📞</div>
                <div>
                  <h3 style={{ color: 'var(--forest)' }}>Contact</h3>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Phone/WhatsApp: <a href={`tel:${resortInfo.phoneRaw}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.phone}</a>
                    {' / '}
                    <a href={`tel:${resortInfo.secondaryPhoneRaw}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.secondaryPhone}</a>
                  </p>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Email: <a href={`mailto:${resortInfo.email}`} style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.email}</a>
                  </p>
                  <p style={{ fontSize: '0.9rem', color: 'var(--muted)' }}>
                    Instagram: <a href={resortInfo.instagramUrl} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--forest)', fontWeight: 600 }}>{resortInfo.instagramHandle}</a>
                  </p>
                </div>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', display: 'flex', gap: '1rem', alignItems: 'flex-start', background: 'var(--forest)', color: '#fff' }}>
                <div className="icon-circle" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }} aria-hidden="true">⏰</div>
                <div>
                  <h3 style={{ color: '#fff' }}>Timings</h3>
                  <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)' }}>Check-in: {resortInfo.checkIn}</p>
                  <p style={{ fontSize: '0.9rem', color: 'rgba(255,255,255,0.95)' }}>Check-out: {resortInfo.checkOut}</p>
                </div>
              </div>

              <button onClick={() => openBooking()} className="primary-btn btn-hover" style={{ border: 'none', cursor: 'pointer' }}>Send a Stay Enquiry</button>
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
          <SectionHeading tag="Frequently Asked Questions" title="Plan Your Visit" />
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

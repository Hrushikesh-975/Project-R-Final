import { useState } from 'react';
import BookingModal from '../components/BookingModal';
import { useSiteConfig } from '../context/SiteConfigContext';
import { resolveMediaUrl } from '../services/api';
import { UsersIcon, ClockIcon, IdCardIcon, UtensilsIcon, BanIcon } from '../components/Icons';

export default function Stay() {
  const { rooms: roomsData, settings: resortInfo, offers } = useSiteConfig();
  const [selectedRoomModal, setSelectedRoomModal] = useState(null);

  const handleEnquireRoom = (roomName) => {
    setSelectedRoomModal(roomName);
  };

  return (
    <main style={{ paddingTop: '80px' }}>
      <section className="section" id="stay" style={{ padding: '38px 0 64px' }}>
        <div className="container">
          <div className="section-heading" style={{ textAlign: 'center', marginBottom: '34px' }}>
            <span className="section-tag fade-up">Accommodations</span>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 700, color: 'var(--forest)' }}>
              Cozy Nature Cottages &amp; Rooms
            </h1>
            <p className="section-desc fade-up" style={{ marginTop: '10px' }}>
              Explore our cottage options and submit an enquiry for your preferred dates. Availability and final confirmation are provided by the resort team.
            </p>
          </div>

          <div className="card-grid cols-3" style={{ gap: '2rem', marginBottom: '4rem' }}>
            {roomsData.map((room) => (
              <article key={room.id} className="room-card">
                <div style={{ position: 'relative', overflow: 'hidden', height: '240px' }}>
                  <img 
                    className="room-img-top" 
                    src={resolveMediaUrl(room.image)} 
                    alt={room.name} 
                    loading="lazy"
                    style={{ objectPosition: 'center top' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: '12px',
                      right: '12px',
                      background: 'rgba(14, 38, 26, 0.84)',
                      color: '#fff',
                      padding: '5px 12px',
                      borderRadius: '50px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      backdropFilter: 'blur(6px)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                  >
                    <UsersIcon size={14} style={{ color: 'var(--gold-light)' }} />
                    {room.capacity}
                  </span>
                </div>
                <div className="room-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    <h3 className="room-card-title" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--forest)' }}>
                      {room.name}
                    </h3>
                    <p className="room-card-meta" style={{ color: 'var(--gold)', fontWeight: 600, fontSize: '0.8rem', marginBottom: '8px' }}>
                      {room.subtitle}
                    </p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--muted)', lineHeight: '1.5', marginBottom: '15px' }}>
                      {room.description}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '20px' }}>
                      {room.amenities.map((amenity, idx) => (
                        <span key={idx} style={{ background: 'var(--cream)', border: '1px solid var(--border)', borderRadius: '50px', padding: '3px 10px', fontSize: '0.725rem', color: 'var(--forest-dark)' }}>
                          ✓ {amenity}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="room-card-footer">
                    <div className="room-card-price">
                      From <span style={{ color: 'var(--forest)', fontSize: '1.2rem', fontWeight: 700 }}>{room.currency} {Number(room.price).toLocaleString('en-IN')}</span> {room.priceUnit}
                      {Number(room.weekend_price) > 0 && Number(room.weekend_price) !== Number(room.price) && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>
                          Weekend: {room.currency}{Number(room.weekend_price).toLocaleString('en-IN')}{room.priceUnit}
                        </div>
                      )}
                    </div>
                    <button 
                      className="btn-pill-enquire btn-hover"
                      onClick={() => handleEnquireRoom(room.name)}
                    >
                      Check Availability
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>

          {offers.length > 0 && (
            <div style={{ marginBottom: '3rem' }}>
              <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
                <p className="section-tag">Special Offers</p>
                <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.4rem, 4vw, 2rem)' }}>Packages &amp; Seasonal Deals</h2>
              </div>
              <div className="card-grid cols-3">
                {offers.map((offer) => (
                  <div key={offer.id} className="icon-card" style={{ textAlign: 'left', background: '#fff' }}>
                    {offer.discount_text && (
                      <span style={{ display: 'inline-block', background: 'var(--gold)', color: 'var(--forest-dark)', fontSize: '0.72rem', fontWeight: 700, padding: '3px 10px', borderRadius: '50px', marginBottom: '6px' }}>
                        {offer.discount_text}
                      </span>
                    )}
                    <h3 style={{ fontSize: '1rem', color: 'var(--forest)', marginBottom: '4px' }}>{offer.title}</h3>
                    {offer.description && <p style={{ fontSize: '0.82rem', lineHeight: 1.5 }}>{offer.description}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ===== HOUSE RULES & STAY POLICIES ===== */}
          <section style={{ background: 'var(--cream)', borderRadius: '24px', padding: '2.25rem 1.25rem', border: '1px solid var(--border)' }}>
            <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
              <p className="section-tag fade-up">Stay Information</p>
              <h2 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif", marginBottom: 0 }}>Resort Policies</h2>
            </div>

            <div className="card-grid cols-4 fade-up" style={{ gap: '1rem', alignItems: 'stretch' }}>
              <div className="icon-card" style={{ textAlign: 'left', padding: '1.35rem', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="icon-circle" style={{ margin: '0 0 0.9rem 0' }}><ClockIcon size={20} /></div>
                <h3 style={{ fontSize: '1rem', color: 'var(--forest)', marginBottom: '0.45rem', lineHeight: 1.3 }}>Check-in / Check-out</h3>
                <p style={{ fontSize: '0.82rem', lineHeight: 1.6, margin: 0 }}>
                  <span style={{ display: 'block' }}>Check-in: <strong>{resortInfo.checkIn}</strong></span>
                  <span style={{ display: 'block' }}>Check-out: <strong>{resortInfo.checkOut}</strong></span>
                </p>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', padding: '1.35rem', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="icon-circle" style={{ margin: '0 0 0.9rem 0' }}><IdCardIcon size={20} /></div>
                <h3 style={{ fontSize: '1rem', color: 'var(--forest)', marginBottom: '0.45rem', lineHeight: 1.3 }}>Booking Policy</h3>
                <p style={{ fontSize: '0.82rem', lineHeight: 1.6, margin: 0 }}>{resortInfo.bookingPolicy || 'Valid Government ID (Aadhaar/Passport/Driving License) required for all adult guests.'}</p>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', padding: '1.35rem', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="icon-circle" style={{ margin: '0 0 0.9rem 0' }}><UtensilsIcon size={20} /></div>
                <h3 style={{ fontSize: '1rem', color: 'var(--forest)', marginBottom: '0.45rem', lineHeight: 1.3 }}>Home Cooked Food</h3>
                <p style={{ fontSize: '0.82rem', lineHeight: 1.6, margin: 0 }}>Authentic local Maharashtrian veg &amp; non-veg meals available on advance notice.</p>
              </div>

              <div className="icon-card" style={{ textAlign: 'left', padding: '1.35rem', background: '#fff', display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                <div className="icon-circle" style={{ margin: '0 0 0.9rem 0' }}><BanIcon size={20} /></div>
                <h3 style={{ fontSize: '1rem', color: 'var(--forest)', marginBottom: '0.45rem', lineHeight: 1.3 }}>Cancellation Policy</h3>
                <p style={{ fontSize: '0.82rem', lineHeight: 1.6, margin: 0 }}>{resortInfo.cancellationPolicy || 'Strictly no smoking inside rooms. Please help us maintain 100% clean nature.'}</p>
              </div>
            </div>
          </section>
        </div>
      </section>

      {/* Booking Modal bound to clicked room */}
      <BookingModal
        isOpen={!!selectedRoomModal}
        onClose={() => setSelectedRoomModal(null)}
        selectedRoom={selectedRoomModal || ''}
      />
    </main>
  );
}

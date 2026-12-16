/* About page */
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { resortInfo } from '../data/resortInfo';
import { LeafIcon, MountainIcon, HomeIcon, UtensilsIcon, WavesIcon, FlameIcon, CloudRainIcon, PlayIcon } from '../components/Icons';

export default function About() {
  const [videoOpen, setVideoOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setVideoOpen(false);
    };
    if (videoOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [videoOpen]);

  return (
    <main style={{ paddingTop: '80px' }}>
      {/* ===== ABOUT ===== */}
      <section id="about" className="section-padding bg-section-fade">
        <div className="container" style={{ textAlign: 'center' }}>
          <p className="section-tag fade-up">Our Story</p>
          <h1 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>
            About {resortInfo.name}
          </h1>
          <p className="about-text fade-up" style={{ maxWidth: '800px', margin: '0 auto', fontSize: '0.95rem', lineHeight: '1.7' }}>
            {resortInfo.name} is located near Parewadi and Pethewadi in Ajara, Maharashtra, offering a peaceful and comfortable stay surrounded by lush greenery, hills, and fresh mountain air. Away from city noise, our resort is an ideal retreat to relax and reconnect with nature.
          </p>

          <div className="card-grid cols-4 fade-up" style={{ marginTop: '2.5rem' }}>
            <div className="icon-card">
              <div className="icon-circle"><LeafIcon size={22} /></div>
              <h3 style={{ color: 'var(--forest)' }}>Eco-Friendly</h3>
              <p>Sustainable practices and clean surrounding nature</p>
            </div>
            <div className="icon-card">
              <div className="icon-circle"><MountainIcon size={22} /></div>
              <h3 style={{ color: 'var(--forest)' }}>Scenic Views</h3>
              <p>Lush greenery and peaceful mist-covered hills</p>
            </div>
            <div className="icon-card">
              <div className="icon-circle"><HomeIcon size={22} /></div>
              <h3 style={{ color: 'var(--forest)' }}>Village Vibes</h3>
              <p>Authentic rural warmth with modern cozy comforts</p>
            </div>
            <div className="icon-card">
              <div className="icon-circle"><UtensilsIcon size={22} /></div>
              <h3 style={{ color: 'var(--forest)' }}>Warm Hospitality</h3>
              <p>Fresh home-cooked food and friendly local service</p>
            </div>
          </div>
        </div>
      </section>

      {/* ===== VIRTUAL TOUR ===== */}
      <section className="section-padding" style={{ backgroundColor: 'var(--cream)' }}>
        <div className="container">
          <div className="about-flex-container">
            <div className="reveal" style={{ flex: '1 1 320px', width: '100%', maxWidth: '480px', marginInline: 'auto' }}>
              <button
                type="button"
                onClick={() => setVideoOpen(true)}
                aria-label="Watch Ajara Nisarga Resort video tour"
                style={{
                  position: 'relative',
                  display: 'block',
                  width: '100%',
                  aspectRatio: '4 / 3',
                  borderRadius: '24px',
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                  boxShadow: '0 20px 45px rgba(23, 61, 43, 0.14)',
                  padding: 0,
                  background: 'var(--forest-dark)',
                  cursor: 'pointer',
                  textAlign: 'left'
                }}
              >
                <img
                  src="/resort-cottage-courtyard.jpeg"
                  alt="Preview of Ajara Nisarga Resort cottage and greenery"
                  loading="lazy"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top', display: 'block' }}
                />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'linear-gradient(180deg, rgba(14, 38, 26, 0.18) 0%, rgba(14, 38, 26, 0.72) 100%)'
                  }}
                />
                <span
                  style={{
                    position: 'absolute',
                    top: '16px',
                    left: '16px',
                    background: 'rgba(255, 255, 255, 0.92)',
                    color: 'var(--forest-dark)',
                    padding: '6px 14px',
                    borderRadius: '50px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    letterSpacing: '0.08em',
                    textTransform: 'uppercase',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <PlayIcon size={11} /> Resort Video Tour
                </span>
                <span className="video-play-btn" aria-hidden="true">
                  <PlayIcon size={22} style={{ marginLeft: '2px' }} />
                </span>
                <div
                  style={{
                    position: 'absolute',
                    left: '18px',
                    right: '18px',
                    bottom: '16px',
                    color: '#fff'
                  }}
                >
                  <strong style={{ display: 'block', fontFamily: "'Playfair Display', serif", fontSize: '1.1rem', marginBottom: '2px' }}>
                    Walk Through Our Grounds
                  </strong>
                  <span style={{ fontSize: '0.8rem', opacity: 0.88 }}>
                    Tap to watch the resort tour video
                  </span>
                </div>
              </button>
            </div>

            <div className="reveal" style={{ flex: '1 1 280px', minWidth: 0, padding: '12px 4px' }}>
              <p className="section-tag" style={{ color: 'var(--gold)', fontWeight: 600, letterSpacing: '0.15em', textTransform: 'uppercase', fontSize: '0.75rem', marginBottom: '10px' }}>
                Nature Experience
              </p>
              <h2 className="section-title" style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.85rem, 5vw, 2.8rem)', color: 'var(--forest)', marginBottom: '16px' }}>
                Experience Wild Serene Beauty
              </h2>
              <p style={{ color: 'var(--muted)', lineHeight: 1.75, marginBottom: '20px', fontSize: '0.98rem', maxWidth: '520px' }}>
                Enjoy a comfortable stay at {resortInfo.name} with peaceful surroundings, nature views, campfire evenings, and swimming pool enjoyment.
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '10px', maxWidth: '460px', marginBottom: '24px' }}>
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 12px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--forest)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <WavesIcon size={16} /> Swimming Pool
                </div>
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 12px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--forest)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FlameIcon size={16} /> Evening Campfire
                </div>
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 12px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--forest)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CloudRainIcon size={16} /> Rain Dance Setup
                </div>
                <div style={{ background: '#fff', border: '1px solid var(--border)', borderRadius: '12px', padding: '10px 12px', fontSize: '0.82rem', fontWeight: 600, color: 'var(--forest)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <UtensilsIcon size={16} /> Home-Cooked Meals
                </div>
              </div>
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <Link to="/contact" className="primary-btn btn-hover">
                  Book Your Stay Now
                </Link>
                <button
                  type="button"
                  onClick={() => setVideoOpen(true)}
                  className="outline-btn btn-hover"
                >
                  Watch Video Tour
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {videoOpen && (
        <div
          className="lightbox open"
          onClick={() => setVideoOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Ajara Nisarga Resort video tour"
          style={{ zIndex: 9999 }}
        >
          <button
            type="button"
            className="close-btn"
            onClick={() => setVideoOpen(false)}
            aria-label="Close video tour"
            style={{ width: '44px', height: '44px' }}
          >
            &times;
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: '92vw', maxHeight: '85vh', display: 'flex', flexDirection: 'column', alignItems: 'center' }}
          >
            <video
              controls
              autoPlay
              playsInline
              poster="/resort-cottage-courtyard.jpeg"
              style={{ maxHeight: '78vh', maxWidth: '90vw', borderRadius: '18px', background: '#000', boxShadow: '0 20px 50px rgba(0,0,0,0.45)' }}
            >
              <source src="/resort2.mp4" type="video/mp4" />
              Your browser does not support HTML video.
            </video>
          </div>
        </div>
      )}
    </main>
  );
}

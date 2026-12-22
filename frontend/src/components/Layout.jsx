import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import RouteAnimations from './RouteAnimations';
import BookingModal from './BookingModal';
import { useSiteConfig } from '../context/SiteConfigContext';
import { resolveMediaUrl } from '../services/api';
import {
  HomeIcon,
  LeafIcon,
  CameraIcon,
  StarIcon,
  PhoneIcon,
  MountainIcon,
  CompassIcon,
  MapPinIcon,
  CalendarIcon,
  ClockIcon,
  MenuIcon,
  CloseIcon
} from './Icons';

const mobileNavItems = [
  { to: '/', label: 'Home', Icon: HomeIcon },
  { to: '/about', label: 'About Us', Icon: LeafIcon },
  { to: '/stay', label: 'Cottages & Stay', Icon: CalendarIcon },
  { to: '/activities', label: 'Things To Do', Icon: CompassIcon },
  { to: '/gallery', label: 'Photo Gallery', Icon: CameraIcon },
  { to: '/sightseeing', label: 'Sightseeing', Icon: MountainIcon },
  { to: '/review', label: 'Guest Reviews', Icon: StarIcon },
  { to: '/contact', label: 'Contact', Icon: PhoneIcon }
];

export default function Layout({ children }) {
  const { settings: resortInfo } = useSiteConfig();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);
  const { pathname } = useLocation();

  // Scroll listener for sticky navbar background styling
  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Lock body scroll & handle Escape key when mobile menu is open
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    if (mobileMenuOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  // Close mobile menu and scroll to top on route change
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMobileMenuOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  const toggleMobile = () => setMobileMenuOpen(!mobileMenuOpen);
  const closeMobile = () => setMobileMenuOpen(false);

  return (
    <>
      <RouteAnimations />

      {/* ===== NAVBAR ===== */}
      <nav className={`navbar ${scrolled ? 'scrolled' : ''}`} id="navbar">
        <div className="container inner">
          <Link to="/" className="logo" aria-label={`${resortInfo.name} Home`}>
            <span className="logo-badge" aria-hidden="true">
              {resortInfo.logoUrl ? (
                <img
                  src={resolveMediaUrl(resortInfo.logoUrl)}
                  alt={`${resortInfo.name} logo`}
                  style={{ width: '100%', height: '100%', borderRadius: '8px', objectFit: 'cover' }}
                />
              ) : (
                <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--gold)' }}>
                  <path d="M11 20A7 7 0 0 1 9.8 6.9C15.5 4.9 17 3.5 17 3.5s1.5 2.5 1.5 7a7 7 0 0 1-7.5 9.5Z" />
                  <path d="M11.5 13.5c3-1 5-3.5 6-7" />
                </svg>
              )}
            </span>
            <span className="logo-text">
              <span className="text-gradient-gold">{resortInfo.name}</span>
            </span>
          </Link>

          <div className="nav-links">
            <Link to="/" className={pathname === '/' ? 'active' : ''}>Home</Link>
            <Link to="/about" className={pathname === '/about' ? 'active' : ''}>About</Link>
            <Link to="/stay" className={pathname === '/stay' ? 'active' : ''}>Stay</Link>
            <Link to="/activities" className={pathname === '/activities' ? 'active' : ''}>Activities</Link>
            <Link to="/gallery" className={pathname === '/gallery' ? 'active' : ''}>Gallery</Link>
            <Link to="/sightseeing" className={pathname === '/sightseeing' ? 'active' : ''}>Sightseeing</Link>
            <Link to="/review" className={pathname === '/review' ? 'active' : ''}>Reviews</Link>
            <Link to="/contact" className={pathname === '/contact' ? 'active' : ''}>Contact</Link>

            <div className="nav-actions">
              <button
                onClick={() => setIsBookingModalOpen(true)}
                className="book-btn book-btn-stay btn-hover"
              >
                Book Stay
              </button>
              <Link to="/bookevent" className="book-btn book-btn-event btn-hover">
                Book Event
              </Link>
            </div>
          </div>

          <button
            className="mobile-toggle"
            onClick={toggleMobile}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobileMenu"
          >
            {mobileMenuOpen ? <CloseIcon size={20} /> : <MenuIcon size={20} />}
          </button>
        </div>

        {/* Mobile menu backdrop */}
        {mobileMenuOpen && (
          <div
            className="mobile-menu-backdrop"
            onClick={closeMobile}
            aria-hidden="true"
          />
        )}

        {/* Mobile drawer menu */}
        <div className={`mobile-menu ${mobileMenuOpen ? 'open' : ''}`} id="mobileMenu" role="dialog" aria-label="Mobile navigation">
          <div className="mobile-drawer-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="mobile-drawer-logo-badge" aria-hidden="true">
                <LeafIcon size={18} />
              </span>
              <div>
                <strong style={{ display: 'block', color: 'var(--cream)', fontFamily: "'Playfair Display', serif", fontSize: '1.05rem', lineHeight: 1.2 }}>
                  {resortInfo.name}
                </strong>
                <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'hsl(40 33% 97% / 0.68)', fontSize: '0.72rem' }}>
                  <MapPinIcon size={11} style={{ color: 'var(--gold)' }} />
                  {resortInfo.locationShort}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={closeMobile}
              aria-label="Close menu"
              className="mobile-drawer-close"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          <div className="mobile-drawer-grid">
            {mobileNavItems.map(({ to, label, Icon }) => {
              const isActive = pathname === to;
              return (
                <Link
                  key={to}
                  to={to}
                  onClick={closeMobile}
                  className={`mobile-drawer-tile ${isActive ? 'active' : ''}`}
                >
                  <span className="mobile-drawer-tile-icon" aria-hidden="true">
                    <Icon size={18} />
                  </span>
                  <span className="mobile-drawer-tile-label">{label}</span>
                </Link>
              );
            })}
          </div>

          <div className="mobile-drawer-actions">
            <button
              type="button"
              onClick={() => { closeMobile(); setIsBookingModalOpen(true); }}
              className="book-btn btn-hover"
              style={{ width: '100%', padding: '12px', border: 'none', borderRadius: '12px' }}
            >
              Check Stay Availability
            </button>
            <Link
              to="/bookevent"
              className="book-btn btn-hover"
              onClick={closeMobile}
              style={{ width: '100%', padding: '12px', background: 'var(--gold)', color: 'var(--forest-dark)', textAlign: 'center', borderRadius: '12px' }}
            >
              Book Event / Package
            </Link>
          </div>

          <div className="mobile-drawer-footer">
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'hsl(40 33% 97% / 0.72)', fontSize: '0.76rem' }}>
              <ClockIcon size={13} style={{ color: 'var(--gold)' }} />
              <span>Check-in &amp; Check-out: {resortInfo.checkIn}</span>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
              <a href={`tel:${resortInfo.phoneRaw}`} className="mobile-drawer-chip">
                <PhoneIcon size={13} /> {resortInfo.phone}
              </a>
              <a href={resortInfo.instagramUrl} target="_blank" rel="noopener noreferrer" className="mobile-drawer-chip">
                {resortInfo.instagramHandle}
              </a>
            </div>
          </div>
        </div>
      </nav>

      {/* Main page content */}
      {children}

      {/* ===== FOOTER ===== */}
      <footer className="footer">
        <div className="container">
          <div className="logo">
            <svg className="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ color: 'var(--gold)' }}>
              <path d="M11 20A7 7 0 0 1 9.8 6.9C15.5 4.9 17 3.5 17 3.5s1.5 2.5 1.5 7a7 7 0 0 1-7.5 9.5Z" />
              <path d="M11.5 13.5c3-1 5-3.5 6-7" />
            </svg>
            <span><span className="text-gradient-gold">{resortInfo.name}</span></span>
          </div>

          <div className="links">
            <Link to="/">Home</Link>
            <Link to="/about">About Us</Link>
            <Link to="/stay">Rooms & Cottages</Link>
            <Link to="/activities">Activities</Link>
            <Link to="/gallery">Gallery</Link>
            <Link to="/sightseeing">Local Sightseeing</Link>
            <Link to="/review">Reviews</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/admin" style={{ opacity: 0.6 }}>Admin Login</Link>
          </div>

          <p className="copy">
            © 2026 {resortInfo.name}. {resortInfo.tagline}. All rights reserved.
          </p>
        </div>
      </footer>

      {/* ===== FLOATING WHATSAPP BUTTON ===== */}
      <a 
        href={`https://wa.me/${resortInfo.whatsappNumber}?text=${encodeURIComponent(`Hello ${resortInfo.name}, I would like to enquire about a stay.`)}`}
        target="_blank" 
        rel="noopener noreferrer" 
        className="whatsapp-float btn-hover" 
        aria-label="Chat with Ajara Nisarga Resort on WhatsApp"
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </a>

      {/* ===== MOBILE BOTTOM NAV ===== */}
      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <Link to="/" className={pathname === '/' ? 'active' : ''}><HomeIcon size={18} /><span className="label">Home</span></Link>
        <Link to="/stay" className={pathname === '/stay' ? 'active' : ''}><LeafIcon size={18} /><span className="label">Stay</span></Link>
        <Link to="/gallery" className={pathname === '/gallery' ? 'active' : ''}><CameraIcon size={18} /><span className="label">Gallery</span></Link>
        <Link to="/review" className={pathname === '/review' ? 'active' : ''}><StarIcon size={18} /><span className="label">Review</span></Link>
        <Link to="/contact" className={pathname === '/contact' ? 'active' : ''} aria-label="Book a stay — go to the contact section">
          <PhoneIcon size={18} style={{ color: 'var(--gold)' }} /><span className="label" style={{ color: 'var(--gold)', fontWeight: 700 }}>Book</span>
        </Link>
      </nav>

      {/* Global Quick Booking Modal */}
      <BookingModal 
        isOpen={isBookingModalOpen} 
        onClose={() => setIsBookingModalOpen(false)} 
      />
    </>
  );
}

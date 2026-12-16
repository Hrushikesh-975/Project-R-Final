import { useEffect } from 'react';
import BookingForm from './BookingForm';

export default function BookingModal({ isOpen, onClose, selectedRoom = '' }) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="booking-modal-overlay" 
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px'
      }}
    >
      <div 
        className="booking-modal-content" 
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          maxWidth: '650px',
          width: '100%',
          maxHeight: '90vh',
          overflowY: 'auto',
          WebkitOverflowScrolling: 'touch',
          background: 'var(--cream)',
          borderRadius: '30px',
          boxShadow: '0 25px 50px rgba(0,0,0,0.3)'
        }}
      >
        <button
          onClick={onClose}
          aria-label="Close booking form"
          style={{
            position: 'absolute',
            top: '14px',
            right: '14px',
            zIndex: 10,
            background: 'rgba(0, 0, 0, 0.08)',
            border: 'none',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            fontSize: '1.35rem',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#333'
          }}
        >
          &times;
        </button>

        <div style={{ padding: '18px 0 6px' }}>
          <div style={{ textAlign: 'center', marginBottom: '12px', padding: '0 20px' }}>
            <span style={{ color: 'var(--gold)', letterSpacing: '2px', textTransform: 'uppercase', fontSize: '0.75rem', fontWeight: 700 }}>
              Ajara Nisarga Resort
            </span>
            <h2 style={{ color: 'var(--forest)', fontFamily: "'Playfair Display', serif", fontSize: '1.8rem', margin: '5px 0' }}>
              Stay Enquiry
            </h2>
            <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>Enquiry only — availability is confirmed by our team.</p>
          </div>
          <BookingForm initialRoom={selectedRoom} />
        </div>
      </div>
    </div>
  );
}

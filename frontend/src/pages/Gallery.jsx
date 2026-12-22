import { useMemo, useState } from 'react';
import Lightbox from '../components/Lightbox';
import { useSiteConfig } from '../context/SiteConfigContext';
import { resolveMediaUrl } from '../services/api';

const categories = ['All', 'Resort', 'Cottages', 'Nature', 'Swimming Pool', 'Activities', 'Food'];

export default function Gallery() {
  const { gallery } = useSiteConfig();
  const [activeCategory, setActiveCategory] = useState('All');
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  const resolvedImages = useMemo(
    () => gallery.map((img) => ({ ...img, src: resolveMediaUrl(img.src) })),
    [gallery]
  );

  const filteredImages = useMemo(() => (
    activeCategory === 'All' ? resolvedImages : resolvedImages.filter((img) => img.category === activeCategory)
  ), [activeCategory, resolvedImages]);

  const openLightbox = (index) => {
    setCurrentIndex(index);
    setLightboxOpen(true);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev === 0 ? filteredImages.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev === filteredImages.length - 1 ? 0 : prev + 1));
  };

  return (
    <main style={{ paddingTop: '80px' }}>
      <section id="gallery" className="section-padding" style={{ background: 'var(--cream)' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <p className="section-tag fade-up">Snapshots of Serenity</p>
          <h1 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif" }}>
            Ajara Nisarga Resort Gallery
          </h1>
          <p className="section-desc fade-up" style={{ marginBottom: '1.5rem', maxWidth: '720px' }}>
            Explore glimpses of the resort, cottages, nature, activities, and experiences. Some images are representative visuals used to illustrate amenities and atmosphere; please contact us for current on-site photos and availability.
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '0.75rem' }} role="tablist" aria-label="Gallery categories">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => { setActiveCategory(cat); setCurrentIndex(0); }}
                style={{
                  padding: '8px 16px',
                  minHeight: '40px',
                  borderRadius: '50px',
                  border: '1px solid var(--forest)',
                  background: activeCategory === cat ? 'var(--forest)' : 'transparent',
                  color: activeCategory === cat ? '#fff' : 'var(--forest)',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease'
                }}
                aria-pressed={activeCategory === cat}
              >
                {cat}
              </button>
            ))}
          </div>

          <p style={{ fontSize: '0.8rem', color: 'var(--muted)', marginBottom: '1.5rem' }}>
            Showing {filteredImages.length} {filteredImages.length === 1 ? 'photo' : 'photos'} — tap any photo to view full size
          </p>

          <div className="gallery-grid fade-up">
            {filteredImages.map((img, index) => (
              <button
                key={`${img.src}-${index}`}
                className="gallery-item"
                onClick={() => openLightbox(index)}
                aria-label={`View image: ${img.alt}`}
                style={{ border: 'none', background: '#fff', padding: 0, width: '100%', display: 'block' }}
              >
                <img src={img.src} alt={img.alt} loading="lazy" />
                <div className="gallery-item-caption">
                  <strong style={{ display: 'block', color: 'var(--gold-light)', fontSize: '0.68rem', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                    {img.category}
                  </strong>
                  <span>{img.alt}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <Lightbox
        isOpen={lightboxOpen}
        images={filteredImages}
        currentIndex={Math.min(currentIndex, Math.max(filteredImages.length - 1, 0))}
        onClose={() => setLightboxOpen(false)}
        onPrev={handlePrev}
        onNext={handleNext}
      />
    </main>
  );
}

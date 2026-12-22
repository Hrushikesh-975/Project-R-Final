/* Reviews page */
import { useState } from 'react';
import { useSiteConfig } from '../context/SiteConfigContext';
import { submitGuestReview } from '../services/api';
import { StarIcon } from '../components/Icons';

export default function Review() {
  const { settings: resortInfo, reviews } = useSiteConfig();

  const [author, setAuthor] = useState('');
  const [city, setCity] = useState('');
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setErrorMsg('');

    const cleanAuthor = author.trim();
    const cleanCity = city.trim();
    const cleanText = text.trim();

    if (cleanAuthor.length < 2) {
      setErrorMsg('Please enter your name.');
      return;
    }
    if (cleanText.length < 10) {
      setErrorMsg('Please share at least a few words (10+ characters) about your stay.');
      return;
    }

    setSubmitting(true);
    try {
      await submitGuestReview({
        author: cleanAuthor,
        city: cleanCity,
        rating,
        text: cleanText
      });
      setSubmitted(true);
      setAuthor('');
      setCity('');
      setRating(5);
      setText('');
    } catch (err) {
      setErrorMsg(err.message || 'Unable to submit review right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main style={{ paddingTop: '80px' }}>
      <section className="section-padding bg-section-fade" style={{ minHeight: '85vh' }}>
        <div className="container" style={{ textAlign: 'center' }}>
          <p className="section-tag fade-up" style={{ color: 'var(--gold)', letterSpacing: '2px', fontWeight: 600 }}>TESTIMONIALS</p>
          <h1 className="section-title fade-up" style={{ fontFamily: "'Playfair Display', serif", fontSize: 'clamp(1.8rem, 6vw, 2.5rem)', marginBottom: '1rem', color: 'var(--forest)' }}>
            What Our Guests Say
          </h1>
          <p className="section-desc fade-up" style={{ marginBottom: '3rem' }}>
            Guest feedback shared with {resortInfo.name}. We display verified guest reviews approved by our team.
          </p>

          {reviews.length === 0 ? (
            <div style={{ background: '#fff', padding: '28px', borderRadius: '20px', maxWidth: '520px', margin: '0 auto 2.5rem', color: 'var(--muted)' }}>
              Be the first guest to share your experience below!
            </div>
          ) : (
            <div className="card-grid cols-3 fade-up" style={{ gap: '1.5rem', marginBottom: '3rem' }}>
              {reviews.map((rev, idx) => {
                const starsCount = Math.min(5, Math.max(1, Number(rev.rating) || 5));
                return (
                  <div
                    key={rev.id || idx}
                    className="icon-card"
                    style={{ padding: '2rem', borderRadius: '25px', background: '#fff', textAlign: 'left', border: '1px solid rgba(26, 58, 26, 0.05)', boxShadow: '0 4px 15px rgba(0,0,0,0.03)', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
                  >
                    <div>
                      <div style={{ color: 'var(--gold)', marginBottom: '1rem', display: 'flex', gap: '4px' }} aria-label={`${starsCount} out of 5 stars`}>
                        {Array.from({ length: 5 }).map((_, starIdx) => (
                          <StarIcon key={starIdx} size={16} filled={starIdx < starsCount} />
                        ))}
                      </div>
                      <p style={{ fontStyle: 'italic', fontSize: '0.9rem', color: 'var(--muted)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
                        &ldquo;{String(rev.text || '').replace(/^"+|"+$/g, '')}&rdquo;
                      </p>
                    </div>
                    <div style={{ borderTop: '1px solid #eee', paddingTop: '0.85rem' }}>
                      <h4 style={{ margin: 0, fontSize: '1rem', color: 'var(--forest)' }}>{rev.author}</h4>
                      {rev.city && <small style={{ color: 'var(--gold)', fontWeight: 600 }}>{rev.city}</small>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Share Your Review Form */}
          <div style={{ background: '#fff', padding: '30px', borderRadius: '24px', maxWidth: '640px', margin: '0 auto', boxShadow: '0 10px 30px rgba(0,0,0,0.05)', textAlign: 'left', border: '1px solid var(--border)' }}>
            <div style={{ textAlign: 'center', marginBottom: '20px' }}>
              <p className="section-tag" style={{ marginBottom: '4px' }}>Visited Recently?</p>
              <h2 style={{ fontFamily: "'Playfair Display', serif", color: 'var(--forest)', fontSize: '1.65rem', marginBottom: '6px' }}>
                Share Your Experience
              </h2>
              <p style={{ color: 'var(--muted)', fontSize: '0.88rem' }}>
                Leave a review for {resortInfo.shortName}. Once reviewed by our team, it will be displayed on this page.
              </p>
            </div>

            {submitted ? (
              <div style={{ background: '#e8f5e9', border: '1px solid #a5d6a7', color: '#1b5e20', padding: '20px', borderRadius: '16px', textAlign: 'center' }}>
                <strong style={{ display: 'block', fontSize: '1.05rem', marginBottom: '6px' }}>Thank you for your review!</strong>
                <p style={{ fontSize: '0.88rem', marginBottom: '14px' }}>
                  Your feedback has been sent to the {resortInfo.shortName} team and will appear on the website once approved.
                </p>
                <button
                  type="button"
                  onClick={() => setSubmitted(false)}
                  className="outline-btn"
                >
                  Write Another Review
                </button>
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleSubmit} noValidate style={{ padding: 0, boxShadow: 'none' }}>
                {errorMsg && (
                  <div role="alert" style={{ background: '#ffebee', color: '#c62828', padding: '10px 14px', borderRadius: '10px', fontSize: '0.88rem', marginBottom: '14px', borderLeft: '4px solid #c62828' }}>
                    {errorMsg}
                  </div>
                )}

                <div className="row" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="review-author">Your Name *</label>
                    <input
                      id="review-author"
                      type="text"
                      required
                      maxLength={80}
                      value={author}
                      onChange={(e) => setAuthor(e.target.value)}
                      placeholder="e.g. Sneha Patil"
                    />
                  </div>
                  <div className="field" style={{ marginBottom: 0 }}>
                    <label htmlFor="review-city">City / Town (optional)</label>
                    <input
                      id="review-city"
                      type="text"
                      maxLength={80}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Kolhapur"
                    />
                  </div>
                </div>

                <div className="field" style={{ marginBottom: '12px' }}>
                  <label>Your Rating *</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', padding: '6px 0' }}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRating(star)}
                        aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                        style={{
                          background: star <= rating ? 'hsl(38 60% 50% / 0.14)' : '#f5f5f5',
                          border: `1px solid ${star <= rating ? 'var(--gold)' : '#ddd'}`,
                          color: star <= rating ? 'var(--gold)' : '#bbb',
                          borderRadius: '10px',
                          padding: '7px 10px',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <StarIcon size={18} filled={star <= rating} />
                      </button>
                    ))}
                    <span style={{ fontSize: '0.82rem', color: 'var(--muted)', marginLeft: '6px', fontWeight: 600 }}>
                      {rating} / 5 Stars
                    </span>
                  </div>
                </div>

                <div className="field" style={{ marginBottom: '16px' }}>
                  <label htmlFor="review-text">Your Review *</label>
                  <textarea
                    id="review-text"
                    rows="3"
                    required
                    maxLength={600}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Tell us about your cottage stay, food, pool, or hospitality..."
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="submit-btn btn-hover"
                  style={{ width: '100%', opacity: submitting ? 0.7 : 1 }}
                >
                  {submitting ? 'Submitting Review...' : 'Submit Review'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

import { useState } from 'react';
import { deleteAdminReview, updateAdminReview } from '../../services/api';
import { formatDDMMYYYY } from '../../utils/adminHelpers';
import { StarIcon } from '../Icons';

export default function AdminReviewsTab({ reviews = [], onReload, onNotify, onRefreshPublic }) {
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'approved'

  const pendingCount = reviews.filter((r) => !r.is_approved).length;
  const approvedCount = reviews.filter((r) => Boolean(r.is_approved)).length;

  const filtered = reviews.filter((r) => {
    if (filter === 'pending') return !r.is_approved;
    if (filter === 'approved') return Boolean(r.is_approved);
    return true;
  });

  const handleToggleReview = async (rev) => {
    const nextApproved = !rev.is_approved;
    try {
      await updateAdminReview(rev.id, { is_approved: nextApproved });
      onNotify(
        nextApproved
          ? `Review by ${rev.author} is now displayed on the public Reviews page.`
          : `Review by ${rev.author} is now hidden from the public website.`,
        'success'
      );
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to update review.', 'error');
    }
  };

  const handleDeleteReview = async (rev) => {
    if (!window.confirm(`Delete review by "${rev.author}" permanently?`)) return;
    try {
      await deleteAdminReview(rev.id);
      onNotify('Review deleted.', 'success');
      await onReload();
      await onRefreshPublic();
    } catch (err) {
      onNotify(err.message || 'Failed to delete review.', 'error');
    }
  };

  return (
    <div className="admin-section">
      <div className="admin-toolbar">
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`admin-pill-btn ${filter === 'all' ? 'active' : ''}`}
          >
            All Reviews ({reviews.length})
          </button>
          <button
            type="button"
            onClick={() => setFilter('pending')}
            className={`admin-pill-btn ${filter === 'pending' ? 'active' : ''}`}
          >
            Pending Approval ({pendingCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('approved')}
            className={`admin-pill-btn ${filter === 'approved' ? 'active' : ''}`}
          >
            Displayed on Website ({approvedCount})
          </button>
        </div>
      </div>

      <div className="admin-card">
        <div className="admin-card-head">
          <div>
            <h2>Guest Reviews ({filtered.length})</h2>
            <p>All reviews submitted by guests appear here. Choose which reviews to display on the public website.</p>
          </div>
        </div>

        {filtered.length === 0 ? (
          <p style={{ color: 'var(--muted)', fontSize: '0.9rem', padding: '16px 0' }}>
            {filter === 'pending' ? 'No pending reviews waiting for approval.' : 'No guest reviews found.'}
          </p>
        ) : (
          <div style={{ display: 'grid', gap: '12px' }}>
            {filtered.map((rev) => {
              const approved = Boolean(rev.is_approved);
              const stars = Math.min(5, Math.max(1, Number(rev.rating) || 5));
              return (
                <div
                  key={rev.id}
                  style={{
                    border: `1px solid ${approved ? 'var(--border)' : '#ffe082'}`,
                    background: approved ? '#fcfdfc' : '#fffdf5',
                    borderRadius: '14px',
                    padding: '16px'
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '10px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong style={{ color: 'var(--forest)', fontSize: '1.02rem' }}>{rev.author}</strong>
                        {rev.city && <span style={{ fontSize: '0.8rem', color: 'var(--muted)' }}>({rev.city})</span>}
                        <span
                          style={{
                            padding: '2px 10px',
                            borderRadius: '50px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            background: approved ? '#e8f5e9' : '#fff8e1',
                            color: approved ? '#1b5e20' : '#a15c00'
                          }}
                        >
                          {approved ? 'Displayed on Website' : 'Pending Approval'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '3px', color: 'var(--gold)', marginTop: '5px' }}>
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <StarIcon key={idx} size={14} filled={idx < stars} />
                        ))}
                        <span style={{ fontSize: '0.76rem', color: 'var(--muted)', marginLeft: '6px' }}>
                          {stars}/5 · Submitted: {formatDDMMYYYY(rev.created_at)}
                        </span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => handleToggleReview(rev)}
                        className={`admin-chip-btn ${approved ? '' : 'green'}`}
                      >
                        {approved ? 'Hide from Website' : 'Display on Website'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteReview(rev)}
                        className="admin-chip-btn danger"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <p style={{ margin: '10px 0 0', fontSize: '0.9rem', lineHeight: 1.55, color: 'var(--forest-dark)' }}>
                    &ldquo;{rev.review_text}&rdquo;
                  </p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

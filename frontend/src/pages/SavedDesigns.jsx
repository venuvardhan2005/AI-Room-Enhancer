import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '../App';
import { api } from '../api';
import BeforeAfterSlider from '../components/BeforeAfterSlider';

function DeleteDialog({ onConfirm, onCancel, loading }) {
  useEffect(() => {
    const handleEsc = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [onCancel]);

  return (
    <div className="logout-backdrop" onClick={onCancel} role="presentation">
      <div
        className="logout-dialog"
        role="alertdialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="logout-dialog__icon">
          <svg width="28" height="28" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8"
              d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
        </div>
        <h2 className="logout-dialog__title">Remove saved design?</h2>
        <p className="logout-dialog__desc">
          This design will be removed from your saved collection. You can save it again later.
        </p>
        <div className="logout-dialog__actions">
          <button className="btn btn--subtle logout-dialog__btn-cancel" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
          <button className="btn logout-dialog__btn-confirm" onClick={onConfirm} disabled={loading}>
            {loading ? <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> : 'Remove'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function SavedDesigns() {
  const navigate = useNavigate();
  const addToast = useToast();

  const [designs, setDesigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null); // { id, generatedDesignId }
  const [deleting, setDeleting] = useState(false);
  const [sliderView, setSliderView] = useState(null); // saved design id

  const fetchSaved = useCallback(() => {
    setLoading(true);
    api.getSavedDesigns()
      .then(data => setDesigns(data.results || []))
      .catch(err => addToast(err.message || 'Could not load saved designs', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  useEffect(() => { fetchSaved(); }, [fetchSaved]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.removeSavedDesign(deleteTarget.id);
      setDesigns(prev => prev.filter(d => d.id !== deleteTarget.id));
      addToast('Design removed from saved', 'info');
    } catch (err) {
      addToast(err.message || 'Could not remove design', 'error');
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  if (loading) {
    return (
      <div className="container animate-fade-in">
        <div style={{ marginBottom: 'var(--space-8)' }}>
          <div className="skeleton" style={{ height: 32, width: '30%', marginBottom: 'var(--space-2)' }} />
          <div className="skeleton" style={{ height: 16, width: '50%' }} />
        </div>
        <div className="sd-grid">
          {[1,2,3,4].map(n => (
            <div key={n} className="bento-card sd-skeleton">
              <div className="skeleton" style={{ height: 200, borderRadius: 'var(--radius-md)', marginBottom: 'var(--space-4)' }} />
              <div className="skeleton" style={{ height: 16, width: '60%', marginBottom: 'var(--space-2)' }} />
              <div className="skeleton" style={{ height: 12, width: '80%' }} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container animate-fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-4)', marginBottom: 'var(--space-8)' }}>
        <div>
          <button
            onClick={() => navigate('/dashboard')}
            className="btn btn--subtle flex items-center gap-2 text-sm"
            style={{ marginBottom: 'var(--space-3)' }}
          >
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
            </svg>
            Back to Dashboard
          </button>
          <h1 style={{ marginBottom: 'var(--space-1)' }}>My Saved Designs</h1>
          <p className="text-muted">
            {designs.length} saved {designs.length === 1 ? 'design' : 'designs'}
          </p>
        </div>
        <Link to="/upload" className="btn btn--dark">
          <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          New Design
        </Link>
      </div>

      {/* Empty state */}
      {designs.length === 0 && (
        <div className="bento-card empty-state" style={{ textAlign: 'center', padding: 'var(--space-16)' }}>
          <div className="empty-state__icon" style={{ width: 64, height: 64, margin: '0 auto var(--space-5)' }}>
            <svg width="32" height="32" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
            </svg>
          </div>
          <h3 style={{ marginBottom: 'var(--space-2)' }}>No saved designs yet</h3>
          <p className="text-muted" style={{ marginBottom: 'var(--space-6)' }}>
            Generate a room design and save your favourites to access them here.
          </p>
          <Link to="/upload" className="btn btn--primary">
            Create Your First Design
          </Link>
        </div>
      )}

      {/* Gallery grid */}
      {designs.length > 0 && (
        <div className="sd-grid">
          {designs.map((saved) => {
            const isSlider = sliderView === saved.id;
            return (
              <div key={saved.id} className="sd-card bento-card">
                {/* Image area */}
                <div className="sd-card__image-wrap">
                  {isSlider ? (
                    <BeforeAfterSlider
                      beforeSrc={saved.original_image}
                      afterSrc={saved.generated_image}
                      beforeLabel="Original"
                      afterLabel={`Variation ${saved.variation_num}`}
                    />
                  ) : (
                    <img
                      src={saved.generated_image}
                      alt={`Saved design variation ${saved.variation_num}`}
                      className="sd-card__img"
                      loading="lazy"
                    />
                  )}

                  {/* Variation badge */}
                  <span className="sd-card__var-badge">Variation {saved.variation_num}</span>
                </div>

                {/* Info */}
                <div className="sd-card__body">
                  <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
                    {saved.style_display && (
                      <span className="badge badge--primary">🎨 {saved.style_display}</span>
                    )}
                    {saved.budget_range_display && (
                      <span className="badge" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)' }}>
                        💰 {saved.budget_range_display}
                      </span>
                    )}
                  </div>

                  {saved.design_description && (
                    <p className="text-sm font-semibold" style={{ marginBottom: 'var(--space-1)' }}>
                      {saved.design_description}
                    </p>
                  )}

                  <p className="text-xs text-muted">Saved {saved.saved_at}</p>
                </div>

                {/* Actions */}
                <div className="sd-card__actions">
                  {/* Compare slider toggle */}
                  <button
                    className="btn btn--subtle sd-card__action"
                    onClick={() => setSliderView(isSlider ? null : saved.id)}
                    title={isSlider ? 'Show design' : 'Compare Before & After'}
                  >
                    <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                        d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
                    </svg>
                    {isSlider ? 'Hide' : 'Compare'}
                  </button>

                  {/* View result */}
                  {saved.result_pk && (
                    <Link
                      to={`/result/${saved.result_pk}`}
                      className="btn btn--subtle sd-card__action"
                      title="View full result"
                    >
                      <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      </svg>
                      View
                    </Link>
                  )}

                  {/* Download */}
                  <a
                    href={saved.generated_image}
                    download={`saved-design-${saved.id}.png`}
                    className="btn btn--subtle sd-card__action"
                    title="Download"
                  >
                    <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                        d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                    Download
                  </a>

                  {/* Remove */}
                  <button
                    className="btn sd-card__action sd-card__action--danger"
                    onClick={() => setDeleteTarget({ id: saved.id })}
                    title="Remove from saved"
                  >
                    <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete confirmation dialog */}
      {deleteTarget && (
        <DeleteDialog
          onConfirm={handleDelete}
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          loading={deleting}
        />
      )}
    </div>
  );
}

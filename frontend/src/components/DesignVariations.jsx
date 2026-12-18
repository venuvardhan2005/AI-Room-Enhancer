import React, { useState } from 'react';
import BeforeAfterSlider from './BeforeAfterSlider';
import { api } from '../api';
import { useToast } from '../App';

const VARIATION_ICONS = ['✦', '◈', '❋'];
const VARIATION_COLORS = ['var(--primary)', '#7C3AED', '#059669'];

export default function DesignVariations({
  variations,
  originalImage,
  loading,
  partialErrors,
  onSelectForComparison,
}) {
  const addToast = useToast();
  const [activeSlider, setActiveSlider] = useState(null); // variation id
  const [savingId, setSavingId] = useState(null);
  const [favouriteId, setFavouriteId] = useState(() => variations[0]?.id || null);
  const [fullscreenImage, setFullscreenImage] = useState(null); // { url, title }

  const [savedMap, setSavedMap] = useState(() => {
    const m = {};
    variations.forEach(v => { m[v.id] = { isSaved: v.is_saved, saveId: v.save_id }; });
    return m;
  });

  if (loading) {
    return (
      <div className="dv-loading">
        {[1].map(n => (
          <div key={n} className="dv-skeleton bento-card">
            <div className="dv-skeleton__img" />
            <div className="dv-skeleton__line" style={{ width: '60%' }} />
            <div className="dv-skeleton__line" style={{ width: '80%' }} />
          </div>
        ))}
      </div>
    );
  }

  if (!variations || variations.length === 0) {
    return (
      <div className="bento-card empty-state" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
        <div className="empty-state__icon">
          <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
              d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14" />
          </svg>
        </div>
        <p className="font-semibold" style={{ marginBottom: 'var(--space-1)' }}>No AI design available</p>
        <p className="text-sm text-muted">A room redesign was not generated for this upload.</p>
      </div>
    );
  }

  const isSingleDesign = variations.length === 1;

  const handleSave = async (variation) => {
    setSavingId(variation.id);
    const current = savedMap[variation.id] || {};
    try {
      if (current.isSaved && current.saveId) {
        await api.removeSavedDesign(current.saveId);
        setSavedMap(prev => ({ ...prev, [variation.id]: { isSaved: false, saveId: null } }));
        addToast('Removed from saved designs', 'info');
      } else {
        const result = await api.saveDesign(variation.id);
        setSavedMap(prev => ({ ...prev, [variation.id]: { isSaved: true, saveId: result.id } }));
        addToast('Design saved to My Designs! ❤️', 'success');
      }
    } catch (err) {
      addToast(err.message || 'Could not save design', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handleSetFavourite = (variation) => {
    setFavouriteId(variation.id);
    addToast(`Variation ${variation.variation_num} selected as your favourite! ⭐`, 'success');
  };

  return (
    <div>
      {partialErrors && partialErrors.length > 0 && (
        <div className="dv-warn bento-card" style={{ marginBottom: 'var(--space-4)', background: '#FFFBEB', border: '1px solid #FCD34D' }}>
          <p className="text-sm" style={{ color: '#92400E' }}>
            ⚠️ Some design generation tasks encountered an issue. Showing {variations.length} available design(s).
          </p>
        </div>
      )}

      <div className={`dv-grid ${isSingleDesign ? 'dv-grid--single' : ''}`}>
        {variations.map((variation, index) => {
          const isSaved = savedMap[variation.id]?.isSaved;
          const isSaving = savingId === variation.id;
          const isShowingSlider = activeSlider === variation.id;
          const isFavourite = !isSingleDesign && favouriteId === variation.id;
          const color = VARIATION_COLORS[index] || 'var(--primary)';
          const icon = VARIATION_ICONS[index] || '✦';

          return (
            <div
              key={variation.id}
              className={`dv-card bento-card ${isFavourite ? 'dv-card--favourite' : ''}`}
            >
              {/* Header Badge Row */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-2) var(--space-4)', background: 'var(--bg-subtle)', borderBottom: '1px solid var(--border)' }}>
                <div className="dv-card__badge" style={{ background: color }}>
                  <span>{icon}</span>
                  <span>{isSingleDesign ? 'AI-Powered Redesign' : `Variation ${variation.variation_num}`}</span>
                </div>

                {!isSingleDesign && (
                  <button
                    type="button"
                    onClick={() => handleSetFavourite(variation)}
                    className={`dv-card__fav-btn ${isFavourite ? 'dv-card__fav-btn--active' : ''}`}
                    title={isFavourite ? 'Your favourite variation' : 'Mark as favourite'}
                  >
                    <span style={{ fontSize: '0.9rem' }}>{isFavourite ? '⭐' : '☆'}</span>
                    <span>{isFavourite ? 'Favourite' : 'Set as Favourite'}</span>
                  </button>
                )}
              </div>

              {/* Image or inline slider */}
              <div className="dv-card__image-wrap">
                {isShowingSlider ? (
                  <BeforeAfterSlider
                    beforeSrc={originalImage}
                    afterSrc={variation.generated_image}
                    beforeLabel="Original"
                    afterLabel={isSingleDesign ? 'AI Redesign' : `Variation ${variation.variation_num}`}
                  />
                ) : (
                  <div style={{ position: 'relative', overflow: 'hidden' }}>
                    <img
                      src={variation.generated_image}
                      alt={isSingleDesign ? 'AI-generated room redesign' : `Design variation ${variation.variation_num}`}
                      className="dv-card__img"
                      loading="lazy"
                    />
                    <button
                      type="button"
                      className="dv-card__zoom-btn"
                      onClick={() => setFullscreenImage({
                        url: variation.generated_image,
                        title: isSingleDesign
                          ? 'AI-Powered Redesign'
                          : `Design Variation ${variation.variation_num}: ${variation.design_description}`,
                      })}
                      title="View Full Image"
                      aria-label="View Full Image"
                    >
                      <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                          d="M15 3h6v6m0-6L14 10M9 21H3v-6m0 6l7-7" />
                      </svg>
                    </button>
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="dv-card__body">
                <p className="text-sm font-semibold" style={{ marginBottom: 'var(--space-1)', color }}>
                  {variation.design_description || (isSingleDesign ? 'AI-Powered Redesign' : `Design Variation ${variation.variation_num}`)}
                </p>
                <p className="text-xs text-muted">{variation.ai_model_name}</p>
              </div>

              {/* Action buttons (View Full Image, Compare Before & After, Save Design, Download Image) */}
              <div className="dv-card__actions">
                {/* 1. View Full Image */}
                <button
                  type="button"
                  className="btn btn--subtle dv-card__action-btn"
                  onClick={() => setFullscreenImage({
                    url: variation.generated_image,
                    title: isSingleDesign
                      ? 'AI-Powered Redesign'
                      : `Variation ${variation.variation_num}: ${variation.design_description}`,
                  })}
                  title="View full resolution image"
                >
                  <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  View Full
                </button>

                {/* 2. Compare Before & After */}
                <button
                  type="button"
                  className={`btn btn--subtle dv-card__action-btn ${isShowingSlider ? 'btn--primary' : ''}`}
                  onClick={() => {
                    setActiveSlider(isShowingSlider ? null : variation.id);
                    if (onSelectForComparison) onSelectForComparison(variation);
                  }}
                  title={isShowingSlider ? 'Hide comparison slider' : 'Compare Before & After'}
                >
                  <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                      d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                  </svg>
                  {isShowingSlider ? 'Hide Slider' : 'Compare'}
                </button>

                {/* 3. Save Design */}
                <button
                  type="button"
                  className={`btn dv-card__action-btn ${isSaved ? 'btn--primary' : 'btn--outline'}`}
                  onClick={() => handleSave(variation)}
                  disabled={isSaving}
                  title={isSaved ? 'Remove from saved designs' : 'Save design'}
                >
                  {isSaving ? (
                    <span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} />
                  ) : (
                    <svg width="13" height="13" fill={isSaved ? 'currentColor' : 'none'}
                      stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                        d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                    </svg>
                  )}
                  {isSaved ? 'Saved' : 'Save'}
                </button>

                {/* 4. Download Image */}
                <a
                  href={variation.generated_image}
                  download={isSingleDesign ? 'ai-room-design.png' : `ai-design-variation-${variation.variation_num}.png`}
                  className="btn btn--subtle dv-card__action-btn"
                  title="Download image file"
                >
                  <svg width="13" height="13" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                      d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  Download
                </a>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lightbox Full Image Modal */}
      {fullscreenImage && (
        <div
          className="ba-slider__fullscreen-overlay"
          onClick={() => setFullscreenImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            className="ba-slider__fullscreen-close"
            onClick={() => setFullscreenImage(null)}
            aria-label="Close"
          >
            ✕
          </button>
          <div
            className="bento-card"
            style={{ maxWidth: '90vw', maxHeight: '90vh', padding: 'var(--space-4)', overflow: 'hidden', textAlign: 'center', background: 'var(--bg-card)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-semibold text-sm" style={{ marginBottom: 'var(--space-3)' }}>
              {fullscreenImage.title}
            </p>
            <img
              src={fullscreenImage.url}
              alt="Full view"
              style={{ maxWidth: '100%', maxHeight: '78vh', objectFit: 'contain', borderRadius: 'var(--radius-md)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

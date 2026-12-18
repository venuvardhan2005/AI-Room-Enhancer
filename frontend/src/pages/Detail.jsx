import React, { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useToast } from '../App';
import { api } from '../api';
import BeforeAfterSlider from '../components/BeforeAfterSlider';
import DesignVariations from '../components/DesignVariations';
import BudgetBreakdown from '../components/BudgetBreakdown';
import FurnitureRecommendations from '../components/FurnitureRecommendations';

// ── Section wrapper ──
function Section({ id, title, subtitle, children, badge }) {
  return (
    <section id={id} style={{ marginBottom: 'var(--space-12)' }}>
      <div className="section-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          <h2 className="section-header__title">{title}</h2>
          {badge && <span className="badge badge--primary">{badge}</span>}
        </div>
        {subtitle && <p className="section-header__subtitle">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

// ── Tab navigation for quick-jump ──
const SECTIONS = [
  { id: 'original',      label: '📷 Original' },
  { id: 'variations',    label: '✨ AI Designs' },
  { id: 'comparison',    label: '↔ Compare' },
  { id: 'budget',        label: '💰 Budget' },
  { id: 'furniture',     label: '🛋 Furniture' },
  { id: 'feedback',      label: '💬 Feedback' },
];

export default function Detail() {
  const { pk } = useParams();
  const addToast = useToast();

  const [result, setResult]                       = useState(null);
  const [loading, setLoading]                     = useState(true);
  const [variations, setVariations]               = useState([]);
  const [varLoading, setVarLoading]               = useState(true);
  const [activeCompareVar, setActiveCompareVar]   = useState(null);
  const [budgetData, setBudgetData]               = useState(null);
  const [budgetLoading, setBudgetLoading]         = useState(true);
  const [furnitureData, setFurnitureData]         = useState(null);
  const [furnitureLoading, setFurnitureLoading]   = useState(true);
  const [comment, setComment]                     = useState('');
  const [rating, setRating]                       = useState(5);
  const [submitting, setSubmitting]               = useState(false);
  const [partialErrors, setPartialErrors]         = useState([]);

  // ── Load core result ──
  const fetchResult = useCallback(() => {
    api.getResult(pk)
      .then(setResult)
      .catch(err => addToast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [pk, addToast]);

  useEffect(() => { fetchResult(); }, [fetchResult]);

  // ── Load variations once we know the upload_pk ──
  useEffect(() => {
    if (!result?.upload_pk) return;
    setVarLoading(true);
    api.getVariations(result.upload_pk)
      .then(data => {
        const list = data.variations || [];
        setVariations(list);
        if (list.length > 0 && !activeCompareVar) {
          setActiveCompareVar(list[0]);
        }
        if (data.partial_errors) setPartialErrors(data.partial_errors);
      })
      .catch(err => {
        console.warn('Variations load failed:', err.message);
      })
      .finally(() => setVarLoading(false));
  }, [result?.upload_pk]);

  // ── Load budget breakdown ──
  useEffect(() => {
    if (!result?.upload_pk) return;
    setBudgetLoading(true);
    api.getBudgetBreakdown(result.upload_pk)
      .then(setBudgetData)
      .catch(err => console.warn('Budget breakdown failed:', err.message))
      .finally(() => setBudgetLoading(false));
  }, [result?.upload_pk]);

  // ── Load furniture recommendations ──
  useEffect(() => {
    if (!result?.upload_pk) return;
    setFurnitureLoading(true);
    api.getFurnitureRecommendations(result.upload_pk)
      .then(setFurnitureData)
      .catch(err => console.warn('Furniture recs failed:', err.message))
      .finally(() => setFurnitureLoading(false));
  }, [result?.upload_pk]);

  const handleFeedback = async (e) => {
    e.preventDefault();
    if (!comment.trim()) { addToast('Please add a comment', 'error'); return; }
    setSubmitting(true);
    try {
      await api.submitFeedback(pk, comment, rating);
      addToast('Thank you for your feedback!', 'success');
      setComment('');
      setRating(5);
      fetchResult();
    } catch (err) {
      addToast(err.message || 'Could not submit feedback', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ display: 'flex', justifyContent: 'center', paddingTop: 'var(--space-20)' }}>
        <div className="spinner" style={{ borderColor: 'var(--border)', borderTopColor: 'var(--primary)', width: 40, height: 40 }} />
      </div>
    );
  }

  if (!result) return null;

  // Selected after-image for comparison slider
  const comparisonAfterSrc = activeCompareVar?.generated_image || result.redesigned_image;
  const comparisonAfterLabel = activeCompareVar
    ? variations.length > 1
      ? `Variation ${activeCompareVar.variation_num}`
      : 'AI-Powered Redesign'
    : 'AI Redesign';

  return (
    <div className="container animate-fade-in">

      {/* ── Page Header ── */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
        flexWrap: 'wrap', gap: 'var(--space-4)', marginBottom: 'var(--space-6)' }}>
        <div>
          <p className="stat-label" style={{ color: 'var(--primary)', marginBottom: 'var(--space-2)' }}>✨ Redesign Complete</p>
          <h1 style={{ marginBottom: 'var(--space-2)' }}>{result.style_display} Redesign</h1>
          <div className="flex items-center gap-2" style={{ flexWrap: 'wrap' }}>
            <span className="badge badge--primary">🎨 {result.style_display}</span>
            {result.budget_range_display && (
              <span className="badge" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontWeight: 600 }}>
                💰 {result.budget_range_display}
              </span>
            )}
            {result.room_type_display && (
              <span className="badge" style={{ background: 'var(--bg-subtle)', border: '1px solid var(--border)', color: 'var(--text-primary)' }}>
                🏠 {result.room_type_display}
              </span>
            )}
          </div>
        </div>
        <Link to="/upload" className="btn btn--dark">
          <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
          </svg>
          New Design
        </Link>
      </div>

      {/* ── Quick-jump tabs ── */}
      <div className="detail-tabs">
        {SECTIONS.map(s => (
          <a key={s.id} href={`#${s.id}`} className="detail-tab">
            {s.label}
          </a>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════
          SECTION 1 — Original Room Image
      ══════════════════════════════════════════════════════ */}
      <Section
        id="original"
        title="Your Original Room"
        subtitle="The uploaded photo used as the geometric foundation for your AI redesign"
      >
        <div className="image-card" style={{ maxWidth: 700, margin: '0 auto' }}>
          <img src={result.original_image} alt="Original room" loading="lazy" />
          <span className="image-card__label">
            <svg width="14" height="14" fill="currentColor" viewBox="0 0 20 20">
              <path d="M4 3a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V5a2 2 0 00-2-2H4zm12 12H4V5h12v10z" />
            </svg>
            Original Room
          </span>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════════════
          SECTION 2 — AI Generated Design
      ══════════════════════════════════════════════════════ */}
      <Section
        id="variations"
        title={variations.length > 1 ? 'AI Generated Designs' : 'AI-Powered Redesign'}
        subtitle={variations.length > 1
          ? 'Your saved designs from this room are displayed below.'
          : 'One realistic design generated from your room photo and selected preferences.'}
        badge={variations.length > 1
          ? `${variations.length} Designs`
          : variations.length === 1 ? 'AI-Powered Redesign' : undefined}
      >
        <DesignVariations
          variations={variations}
          originalImage={result.original_image}
          loading={varLoading}
          partialErrors={partialErrors}
          onSelectForComparison={(variation) => {
            setActiveCompareVar(variation);
            const compEl = document.getElementById('comparison');
            if (compEl) compEl.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      </Section>

      {/* ══════════════════════════════════════════════════════
          SECTION 3 — Before & After Comparison
      ══════════════════════════════════════════════════════ */}
      <Section
        id="comparison"
        title="Before & After Comparison"
        subtitle="Drag the interactive slider horizontally to contrast your original room against the AI redesign"
      >
        {/* Variation Switcher Pills */}
        {variations.length > 1 && (
          <div className="flex items-center gap-2 mb-4" style={{ flexWrap: 'wrap' }}>
            <span className="text-xs text-muted font-bold" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Select Variation to Compare:
            </span>
            {variations.map((v) => {
              const isSelected = activeCompareVar?.id === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  className={`btn btn--sm ${isSelected ? 'btn--primary' : 'btn--subtle'}`}
                  onClick={() => setActiveCompareVar(v)}
                  style={{ fontSize: '0.8125rem' }}
                >
                  Variation {v.variation_num}
                </button>
              );
            })}
          </div>
        )}

        <BeforeAfterSlider
          beforeSrc={result.original_image}
          afterSrc={comparisonAfterSrc}
          beforeLabel="Original Room"
          afterLabel={comparisonAfterLabel}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--space-3)' }}>
          <a
            href={comparisonAfterSrc}
            download={`${comparisonAfterLabel.toLowerCase().replace(/\s+/g, '-')}.png`}
            className="btn btn--subtle"
            style={{ fontSize: '0.8125rem' }}
          >
            <svg width="14" height="14" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Download {comparisonAfterLabel}
          </a>
        </div>
      </Section>

      {/* ══════════════════════════════════════════════════════
          SECTION 4 — AI Budget Breakdown
      ══════════════════════════════════════════════════════ */}
      <Section
        id="budget"
        title="AI Renovation Cost Breakdown"
        subtitle="Estimated cost allocation across key renovation categories (Approximate estimates in Indian Rupees ₹)"
      >
        {!budgetLoading && !budgetData ? (
          <div className="bento-card" style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--text-muted)' }}>
            <p>Budget breakdown not available for this design.</p>
          </div>
        ) : (
          <BudgetBreakdown data={budgetData} loading={budgetLoading} />
        )}
      </Section>

      {/* ══════════════════════════════════════════════════════
          SECTION 5 — AI Furniture Recommendations
      ══════════════════════════════════════════════════════ */}
      <Section
        id="furniture"
        title="AI Furniture & Decor Recommendations"
        subtitle="Curated furniture pieces, lighting, and decor specifically matched to your design style and budget"
      >
        {!furnitureLoading && !furnitureData ? (
          <div className="bento-card" style={{ textAlign: 'center', padding: 'var(--space-8)', color: 'var(--text-muted)' }}>
            <p>Furniture recommendations not available for this design.</p>
          </div>
        ) : (
          <FurnitureRecommendations data={furnitureData} loading={furnitureLoading} />
        )}
      </Section>

      {/* ══════════════════════════════════════════════════════
          SECTION 6 — AI Prompt & Feedback
      ══════════════════════════════════════════════════════ */}
      <Section id="feedback" title="AI Prompt & Feedback">
        {/* AI Prompt Used */}
        <div className="bento-card" style={{ marginBottom: 'var(--space-6)' }}>
          <h3 style={{ marginBottom: 'var(--space-4)' }}>AI Generation Prompt</h3>
          <div style={{
            background: 'var(--bg-subtle)', borderRadius: 'var(--radius-md)',
            padding: 'var(--space-5)', border: '1px solid var(--border)',
            fontSize: '0.875rem', lineHeight: 1.8, color: 'var(--text-primary)',
            whiteSpace: 'pre-wrap', wordWrap: 'break-word',
          }}>
            {result.prompt_text}
          </div>
        </div>

        {/* Feedback Section */}
        <div className="bento-grid bento-grid--2">
          <div className="bento-card">
            <h3 style={{ marginBottom: 'var(--space-6)' }}>Share Feedback</h3>
            <form onSubmit={handleFeedback} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
              <div className="form-group">
                <label className="form-label">Your Thoughts</label>
                <textarea
                  className="textarea"
                  rows={3}
                  placeholder="Share your thoughts or improvement ideas on this design..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                />
                <span className="form-hint">Tell us what you loved or what you would change</span>
              </div>
              <div className="form-group">
                <label className="form-label">Rate This Design</label>
                <select className="input" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                  <option value={1}>⭐ 1 — Needs substantial improvement</option>
                  <option value={2}>⭐⭐ 2 — Below expectations</option>
                  <option value={3}>⭐⭐⭐ 3 — Decent concept</option>
                  <option value={4}>⭐⭐⭐⭐ 4 — Very good redesign</option>
                  <option value={5}>⭐⭐⭐⭐⭐ 5 — Outstanding transformation</option>
                </select>
              </div>
              <button type="submit" className="btn btn--dark btn--full btn--lg" disabled={submitting}>
                {submitting ? <span className="spinner" /> : 'Submit Feedback'}
              </button>
            </form>
          </div>

          <div>
            <h3 style={{ marginBottom: 'var(--space-6)' }}>Feedback History</h3>
            {result.feedback_list && result.feedback_list.length > 0 ? (
              <div className="flex flex-col gap-2" style={{ maxHeight: 400, overflowY: 'auto' }}>
                {result.feedback_list.map(fb => (
                  <div key={fb.id} className="bento-card" style={{ padding: 'var(--space-4)' }}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-xs font-bold text-muted" style={{ textTransform: 'uppercase', letterSpacing: '0.05em' }}>Review</span>
                      <span className="badge badge--primary">⭐ {fb.rating}/5</span>
                    </div>
                    <p className="text-sm" style={{ marginBottom: 'var(--space-2)', lineHeight: 1.6 }}>{fb.comment}</p>
                    <p className="text-xs text-muted">{fb.created_at}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="bento-card empty-state" style={{ padding: 'var(--space-10)' }}>
                <div className="empty-state__icon">
                  <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                      d="M8 12h.01M12 12h.01M16 12h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="text-sm font-semibold" style={{ marginBottom: 'var(--space-1)' }}>No feedback yet</p>
                <p className="text-xs text-muted">Submit your thoughts above</p>
              </div>
            )}
          </div>
        </div>
      </Section>
    </div>
  );
}

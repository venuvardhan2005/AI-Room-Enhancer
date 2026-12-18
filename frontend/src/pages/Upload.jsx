import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../App';
import { api } from '../api';

/**
 * Combined style + budget options.
 * `style`  — sent to backend as the design style field.
 * `budget` — sent to backend as the budget_range field.
 * `label`  — shown to the user in the dropdown.
 */
const STYLE_BUDGET_OPTIONS = [
  {
    style:  'modern',
    budget: '20000-30000',
    label:  'Modern  (₹20,000 – ₹30,000)',
  },
  {
    style:  'minimalist',
    budget: '10000-20000',
    label:  'Minimalist  (₹10,000 – ₹20,000)',
  },
  {
    style:  'luxury',
    budget: '100000-200000',
    label:  'Luxury  (₹1,00,000 – ₹2,00,000)',
  },
  {
    style:  'scandinavian',
    budget: '20000-50000',
    label:  'Scandinavian  (₹20,000 – ₹50,000)',
  },
  {
    style:  'traditional',
    budget: '30000-50000',
    label:  'Traditional  (₹30,000 – ₹50,000)',
  },
];

const ROOM_TYPE_OPTIONS = [
  { value: 'living_room', label: '🛋️ Living Room' },
  { value: 'bedroom',     label: '🛏️ Bedroom' },
  { value: 'kitchen',     label: '🍳 Kitchen' },
  { value: 'bathroom',    label: '🚿 Bathroom' },
  { value: 'office',      label: '💼 Home Office' },
  { value: 'dining_room', label: '🍽️ Dining Room' },
  { value: 'other',       label: '📦 Other Space' },
];

const makeComboValue = (style, budget) => `${style}||${budget}`;

const parseComboValue = (comboVal) => {
  const [style = '', budget = ''] = (comboVal || '').split('||');
  return { style, budget };
};

const GENERATION_STAGES = [
  { label: 'Analyzing room image & architectural features', progress: 24 },
  { label: 'Generating your AI room redesign', progress: 68 },
  { label: 'Preparing renovation budget breakdown', progress: 84 },
  { label: 'Matching furniture recommendations', progress: 96 },
];

const TIPS = [
  'Pro tip: You can compare Before & After with an interactive slider on the results page.',
  'Your selected room type, design style, budget, and custom ideas guide the redesign.',
  'Your budget breakdown provides realistic Indian Rupee (₹) price ranges for every category.',
  'You can bookmark your favourite designs directly to your Saved Designs gallery.',
];

export default function Upload() {
  const navigate = useNavigate();
  const addToast = useToast();
  const fileInputRef = useRef(null);

  const [preview, setPreview] = useState(null);
  const [file, setFile] = useState(null);

  const defaultOption = STYLE_BUDGET_OPTIONS[0];
  const [comboValue, setComboValue] = useState(
    makeComboValue(defaultOption.style, defaultOption.budget)
  );
  const [roomType, setRoomType] = useState('living_room');
  const [customIdeas, setCustomIdeas] = useState('');
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Generation progress state
  const [currentStageIdx, setCurrentStageIdx] = useState(0);
  const [progressPct, setProgressPct] = useState(10);
  const [tipIdx, setTipIdx] = useState(0);

  const { style, budget } = parseComboValue(comboValue);

  // Smooth stage progression while loading
  useEffect(() => {
    if (!loading) {
      setCurrentStageIdx(0);
      setProgressPct(10);
      return;
    }

    const interval = setInterval(() => {
      setCurrentStageIdx(prev => {
        const next = Math.min(prev + 1, GENERATION_STAGES.length - 1);
        setProgressPct(GENERATION_STAGES[next].progress);
        return next;
      });
      setTipIdx(prev => (prev + 1) % TIPS.length);
    }, 4500);

    return () => clearInterval(interval);
  }, [loading]);

  const handleFile = useCallback((f) => {
    if (!f) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(f.type)) {
      addToast('Please select a valid image (JPG, PNG, or WebP)', 'error');
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      addToast('File too large (max 10MB)', 'error');
      return;
    }
    setFile(f);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(f);
  }, [addToast]);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files?.length) handleFile(e.dataTransfer.files[0]);
  }, [handleFile]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) { addToast('Please upload a room photo', 'error'); return; }
    if (!style || !budget) { addToast('Please select a design style & budget', 'error'); return; }

    setLoading(true);
    setCurrentStageIdx(0);
    setProgressPct(15);

    try {
      const formData = new FormData();
      formData.append('original_image', file);
      formData.append('style', style);
      formData.append('budget_range', budget);
      formData.append('room_type', roomType);
      formData.append('custom_ideas', customIdeas);

      const result = await api.uploadRoom(formData);
      setProgressPct(100);
      addToast('Your AI room redesign is ready!', 'success');
      navigate(`/result/${result.id}`);
    } catch (err) {
      addToast(err.message || 'Something went wrong. Please try again.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container animate-fade-in">

      {/* ── Header ── */}
      <div className="flex items-center justify-between" style={{ marginBottom: 'var(--space-8)' }}>
        <button
          onClick={() => navigate('/dashboard')}
          className="btn btn--subtle flex items-center gap-2 text-sm"
        >
          <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Dashboard
        </button>
        <div className="badge badge--primary">✨ AI-Powered Redesign</div>
      </div>

      <div className="text-center" style={{ marginBottom: 'var(--space-10)' }}>
        <h1 style={{ marginBottom: 'var(--space-2)', fontSize: 'clamp(2rem, 5vw, 3rem)' }}>
          Transform Your Room<br />
          <span className="text-primary">with AI Spatial Intelligence</span>
        </h1>
        <p className="text-muted max-w-xl mx-auto">
          Upload a photo to generate an AI room design, interactive Before &amp; After comparison, realistic budget breakdown, and tailored furniture recommendations.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 'var(--space-8)' }}>

        {/* ── Upload Form ── */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>

          {/* Drop Zone */}
          <div className="bento-card">
            <label className="form-label" style={{ display: 'block', marginBottom: 'var(--space-4)', fontSize: '1rem' }}>
              📸 Room Image
            </label>
            <div
              className={`dropzone ${dragActive ? 'dropzone--active' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
              onDragLeave={() => setDragActive(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="dropzone__input"
                onChange={(e) => handleFile(e.target.files[0])}
                style={{ display: 'none' }}
              />
              <div className="dropzone__icon animate-float">
                <svg width="48" height="48" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1"
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <p className="font-semibold" style={{ marginBottom: 'var(--space-1)' }}>
                Drag &amp; Drop your room photo
              </p>
              <p className="text-sm text-muted">or click to browse your device</p>
              <div className="flex items-center gap-4 mt-4 text-xs text-muted">
                <span>🖼️ JPG or PNG</span>
                <span>•</span>
                <span>📦 Max 10MB</span>
              </div>
            </div>
            <p className="text-xs text-muted" style={{ marginTop: 'var(--space-3)', textAlign: 'center' }}>
              💡 Pro tip: Best results with well-lit, clear photos of your entire room
            </p>
          </div>

          {/* ── Room Type + Combined Style & Budget ── */}
          <div className="bento-card" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>

            {/* Room Type */}
            <div>
              <label
                htmlFor="room-type"
                className="form-label"
                style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)', fontSize: '0.95rem' }}
              >
                🏠 Room Type
              </label>
              <select
                id="room-type"
                className="input"
                value={roomType}
                onChange={(e) => setRoomType(e.target.value)}
                style={{ cursor: 'pointer' }}
              >
                {ROOM_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Combined Design Style & Budget dropdown */}
            <div>
              <label
                htmlFor="style-budget"
                className="form-label"
                style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', marginBottom: 'var(--space-2)', fontSize: '0.95rem' }}
              >
                <svg width="18" height="18" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                  style={{ color: 'var(--primary)', flexShrink: 0 }}>
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"
                    d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
                </svg>
                Design Style &amp; Budget
              </label>

              <select
                id="style-budget"
                className="input"
                value={comboValue}
                onChange={(e) => setComboValue(e.target.value)}
                style={{ cursor: 'pointer' }}
                required
              >
                {STYLE_BUDGET_OPTIONS.map((opt) => {
                  const val = makeComboValue(opt.style, opt.budget);
                  return (
                    <option key={val} value={val}>
                      {opt.label}
                    </option>
                  );
                })}
              </select>

              {/* Confirmation pills */}
              <div className="style-budget-pills">
                <span className="style-budget-pill style-budget-pill--style">
                  🎨 {style.charAt(0).toUpperCase() + style.slice(1)}
                </span>
                <span className="style-budget-pill style-budget-pill--budget">
                  💰 {STYLE_BUDGET_OPTIONS.find(o => o.style === style && o.budget === budget)?.label.split('(')[1]?.replace(')', '').trim() || budget}
                </span>
              </div>
            </div>
          </div>

          {/* Vision Description */}
          <div className="bento-card">
            <label className="form-label" style={{ display: 'block', marginBottom: 'var(--space-3)', fontSize: '1rem' }}>
              💭 Your Vision &amp; Preferences
            </label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Describe your ideas, colour preferences, or specific furnishings..."
              value={customIdeas}
              onChange={(e) => setCustomIdeas(e.target.value)}
            />
            <p className="text-xs text-muted mt-2">
              💡 Examples: "Warm ambient lighting, minimal Scandinavian vibes with plants" or "Luxury modern with brass details"
            </p>
          </div>

          {/* Submit */}
          <button type="submit" className="btn btn--dark btn--full btn--lg" disabled={loading}>
            {loading ? (
              <>
                <span className="spinner" />
                Generating AI Room Design…
              </>
            ) : (
              <>
                <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
                Generate AI Room Design
              </>
            )}
          </button>

          <div className="flex items-center text-xs text-muted" style={{ justifyContent: 'center', gap: 'var(--space-2)' }}>
            <span className="dot dot--pulse dot--primary" />
            AI-Powered Redesign • Before/After Slider • Indian Rupee Cost Breakdown
          </div>
        </form>

        {/* ── Sidebar ── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>

          {/* Live Preview */}
          <div className="bento-card" style={{ position: 'sticky', top: 'calc(64px + var(--space-4))' }}>
            <div className="flex items-center gap-2 mb-4">
              <span className="dot dot--pulse dot--primary" />
              <span className="text-sm font-bold">Live Room Preview</span>
            </div>
            <div style={{
              borderRadius: 'var(--radius-lg)', overflow: 'hidden',
              background: 'var(--bg-subtle)', border: '1px solid var(--border)',
              aspectRatio: '4/3', display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              {preview ? (
                <img src={preview} alt="Room preview" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              ) : (
                <div className="text-center" style={{ padding: 'var(--space-6)' }}>
                  <svg width="32" height="32" fill="none" stroke="currentColor" viewBox="0 0 24 24"
                    style={{ color: 'var(--text-muted)', margin: '0 auto var(--space-3)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5"
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16" />
                  </svg>
                  <p className="text-xs text-muted">Upload a photo to see live preview</p>
                </div>
              )}
            </div>
          </div>

          {/* Features list */}
          <div className="bento-card">
            <div className="flex items-center gap-2 mb-4">
              <svg width="18" height="18" fill="currentColor" viewBox="0 0 20 20" style={{ color: 'var(--primary)' }}>
                <path fillRule="evenodd"
                  d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 17v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.381z"
                  clipRule="evenodd" />
              </svg>
              <span className="font-bold">What You Get</span>
            </div>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', listStyle: 'none', padding: 0, margin: 0 }}>
              {[
                'One AI-generated room design',
                'Interactive Before & After slider',
                'Renovation cost breakdown (₹)',
                'Curated furniture recommendations',
                'One-click save to My Designs gallery',
              ].map((feat, i) => (
                <li
                  key={i}
                  className="flex items-center gap-2 text-sm text-muted"
                  style={{ padding: 'var(--space-1) 0' }}
                >
                  <span className="font-bold text-primary" style={{ minWidth: 20 }}>✓</span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* ── Multi-stage Generation Progress Overlay ── */}
      {loading && (
        <div className="gen-overlay" role="dialog" aria-modal="true" aria-label="AI Generation Progress">
          <div className="gen-modal bento-card">
            <div className="gen-modal__header">
              <div className="gen-modal__badge">
                <span className="dot dot--pulse dot--primary" />
                <span>AI Room Enhancement Engine</span>
              </div>
              <h2 className="gen-modal__title">Crafting Your Redesign</h2>
              <p className="gen-modal__desc">
                Please wait while Cloudflare AI transforms your room photo to match your selections.
              </p>
            </div>

            {/* Overall Progress Bar */}
            <div className="gen-progress">
              <div className="gen-progress__bar" style={{ width: `${progressPct}%` }} />
            </div>
            <div className="flex justify-between items-center text-xs text-muted mb-6">
              <span>Stage {currentStageIdx + 1} of {GENERATION_STAGES.length}</span>
              <span className="font-bold text-primary">{progressPct}%</span>
            </div>

            {/* Stage List */}
            <div className="gen-stages">
              {GENERATION_STAGES.map((stg, idx) => {
                const isDone = idx < currentStageIdx;
                const isCurrent = idx === currentStageIdx;
                return (
                  <div
                    key={idx}
                    className={`gen-stage ${isCurrent ? 'gen-stage--active' : ''} ${isDone ? 'gen-stage--done' : ''}`}
                  >
                    <div className="gen-stage__icon">
                      {isDone ? (
                        '✓'
                      ) : isCurrent ? (
                        <span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} />
                      ) : (
                        idx + 1
                      )}
                    </div>
                    <span className="gen-stage__label">{stg.label}</span>
                  </div>
                );
              })}
            </div>

            {/* Cycling Tip Card */}
            <div className="gen-tip">
              <span className="gen-tip__icon">💡</span>
              <p className="gen-tip__text">{TIPS[tipIdx]}</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Scoped styles ── */}
      <style>{`
        @media (max-width: 768px) {
          .container > div:nth-child(3) {
            grid-template-columns: 1fr !important;
          }
        }

        .style-budget-pills {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: var(--space-2);
          margin-top: var(--space-3);
        }
        .style-budget-pill {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          padding: 3px 10px;
          border-radius: 999px;
          font-size: 0.75rem;
          font-weight: 600;
          letter-spacing: 0.02em;
          white-space: nowrap;
        }
        .style-budget-pill--style {
          background: var(--primary);
          color: #fff;
        }
        .style-budget-pill--budget {
          background: var(--bg-subtle);
          border: 1px solid var(--border);
          color: var(--text-primary);
        }

        /* Generation Progress Modal */
        .gen-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          background: rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: var(--space-4);
          animation: logout-backdrop-in 200ms ease forwards;
        }

        .gen-modal {
          width: 100%;
          max-width: 520px;
          background: var(--bg-card);
          border: 1px solid var(--border);
          border-radius: var(--radius-2xl);
          padding: var(--space-8);
          box-shadow: var(--shadow-xl);
          animation: logout-dialog-in 240ms ease forwards;
        }

        .gen-modal__header {
          text-align: center;
          margin-bottom: var(--space-6);
        }

        .gen-modal__badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 4px 12px;
          border-radius: 999px;
          background: var(--bg-subtle);
          border: 1px solid var(--border);
          font-size: 0.75rem;
          font-weight: 600;
          color: var(--text-muted);
          margin-bottom: var(--space-3);
        }

        .gen-modal__title {
          font-size: 1.5rem;
          font-weight: 800;
          letter-spacing: var(--tracking-tight);
          margin-bottom: var(--space-2);
        }

        .gen-modal__desc {
          font-size: 0.875rem;
          color: var(--text-muted);
          line-height: 1.5;
        }

        .gen-progress {
          height: 8px;
          border-radius: 999px;
          background: var(--bg-subtle);
          overflow: hidden;
          margin-bottom: var(--space-2);
        }

        .gen-progress__bar {
          height: 100%;
          border-radius: 999px;
          background: linear-gradient(90deg, var(--primary) 0%, #7C3AED 50%, #059669 100%);
          transition: width 600ms cubic-bezier(0.4, 0, 0.2, 1);
        }

        .gen-stages {
          display: flex;
          flex-direction: column;
          gap: var(--space-3);
          margin-bottom: var(--space-6);
        }

        .gen-stage {
          display: flex;
          align-items: center;
          gap: var(--space-3);
          padding: var(--space-2) var(--space-3);
          border-radius: var(--radius-md);
          font-size: 0.8125rem;
          color: var(--text-muted);
          transition: all 200ms ease;
        }

        .gen-stage--active {
          background: rgba(var(--primary-rgb, 99, 102, 241), 0.08);
          color: var(--text-primary);
          font-weight: 600;
        }

        .gen-stage--done {
          color: var(--text-secondary);
        }

        .gen-stage__icon {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: var(--bg-subtle);
          border: 1px solid var(--border);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.7rem;
          font-weight: 700;
          flex-shrink: 0;
        }

        .gen-stage--active .gen-stage__icon {
          border-color: var(--primary);
          color: var(--primary);
          background: var(--bg-card);
        }

        .gen-stage--done .gen-stage__icon {
          background: #059669;
          border-color: #059669;
          color: #fff;
        }

        .gen-tip {
          display: flex;
          gap: var(--space-3);
          padding: var(--space-3) var(--space-4);
          border-radius: var(--radius-md);
          background: var(--bg-subtle);
          border: 1px solid var(--border);
          align-items: flex-start;
        }

        .gen-tip__icon {
          font-size: 1rem;
          flex-shrink: 0;
        }

        .gen-tip__text {
          font-size: 0.75rem;
          color: var(--text-muted);
          line-height: 1.5;
          margin: 0;
        }
      `}</style>
    </div>
  );
}

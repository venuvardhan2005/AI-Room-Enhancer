import React, { useState } from 'react';

const CATEGORY_ICONS = {
  'Beds & Sofas':          '🛋️',
  'Tables & Chairs':       '🪑',
  'Wardrobes & Storage':   '🗄️',
  'Lighting':              '💡',
  'Curtains':              '🪟',
  'Wall Decorations':      '🖼️',
  'Floor Decorations':     '🪴',
};

function formatINR(amount) {
  if (!amount && amount !== 0) return '—';
  return '₹' + Number(amount).toLocaleString('en-IN');
}

export default function FurnitureRecommendations({ data, loading }) {
  const [activeCategory, setActiveCategory] = useState('All');

  if (loading) {
    return (
      <div className="fr-skeleton">
        {[1,2,3,4].map(n => (
          <div key={n} className="fr-skeleton__card bento-card">
            <div className="fr-skeleton__icon" />
            <div style={{ flex: 1 }}>
              <div className="fr-skeleton__line" style={{ width: '50%' }} />
              <div className="fr-skeleton__line" style={{ width: '80%', marginTop: 6 }} />
              <div className="fr-skeleton__line" style={{ width: '60%', marginTop: 6 }} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  const { items = [], source, disclaimer } = data;

  // Get unique categories for filter
  const categories = ['All', ...new Set(items.map(i => i.category))];

  const filtered = activeCategory === 'All'
    ? items
    : items.filter(i => i.category === activeCategory);

  if (items.length === 0) {
    return (
      <div className="bento-card empty-state" style={{ textAlign: 'center', padding: 'var(--space-12)' }}>
        <p className="font-semibold">No recommendations available</p>
        <p className="text-sm text-muted">Could not generate furniture recommendations for this design.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Category filter pills */}
      <div className="fr-filters">
        {categories.map(cat => (
          <button
            key={cat}
            className={`fr-filter-pill ${activeCategory === cat ? 'fr-filter-pill--active' : ''}`}
            onClick={() => setActiveCategory(cat)}
          >
            {CATEGORY_ICONS[cat] || ''} {cat}
          </button>
        ))}
      </div>

      {/* Recommendation cards */}
      <div className="fr-grid">
        {filtered.map((item, i) => {
          const icon = CATEGORY_ICONS[item.category] || '📦';
          return (
            <div key={i} className="fr-card bento-card">
              {/* Category badge */}
              <div className="fr-card__badge">
                <span>{icon}</span>
                <span>{item.category}</span>
              </div>

              {/* Product name & description */}
              <h4 className="fr-card__name">{item.name}</h4>
              <p className="text-sm text-muted fr-card__desc">{item.description}</p>

              {/* Why it fits */}
              {item.why_it_fits && (
                <div className="fr-card__why">
                  <span className="fr-card__why-icon">💬</span>
                  <p className="text-xs">{item.why_it_fits}</p>
                </div>
              )}

              {/* Placement */}
              {item.placement && (
                <div className="fr-card__placement">
                  <span>📍</span>
                  <p className="text-xs text-muted">{item.placement}</p>
                </div>
              )}

              {/* Price + alternative */}
              <div className="fr-card__footer">
                <div className="fr-card__price">
                  <p className="text-xs text-muted">Est. Price</p>
                  <p className="fr-card__price-value">{formatINR(item.estimated_price)}</p>
                </div>
                {item.alternative && (
                  <div className="fr-card__alt">
                    <p className="text-xs text-muted">Budget Alternative</p>
                    <p className="text-xs font-semibold">{item.alternative}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-muted" style={{ marginTop: 'var(--space-4)', lineHeight: 1.6 }}>
        ℹ️ {source}. {disclaimer}
      </p>
    </div>
  );
}

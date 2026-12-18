import React from 'react';

const CATEGORY_ICONS = {
  'Furniture':         '🛋️',
  'Wall Painting':     '🎨',
  'Lighting':          '💡',
  'Flooring':          '🪵',
  'Curtains':          '🪟',
  'Decorations':       '🌿',
  'Other Accessories': '✨',
};

function formatINR(amount) {
  if (!amount && amount !== 0) return '—';
  return '₹' + Number(amount).toLocaleString('en-IN');
}

function ProgressBar({ min, max, budgetMax }) {
  if (!budgetMax || !max) return null;
  const pct = Math.min(100, Math.round((max / budgetMax) * 100));
  return (
    <div className="bb-progress">
      <div className="bb-progress__bar" style={{ width: `${pct}%` }} />
    </div>
  );
}

export default function BudgetBreakdown({ data, loading }) {
  if (loading) {
    return (
      <div className="bb-skeleton">
        {[1,2,3,4,5,6,7].map(n => (
          <div key={n} className="bb-skeleton__row bento-card">
            <div className="bb-skeleton__icon" />
            <div style={{ flex: 1 }}>
              <div className="bb-skeleton__line" style={{ width: '40%' }} />
              <div className="bb-skeleton__line" style={{ width: '70%', marginTop: 6 }} />
            </div>
            <div className="bb-skeleton__amount" />
          </div>
        ))}
      </div>
    );
  }

  if (!data) return null;

  const { items = [], total_min, total_max, budget_min, budget_max,
          budget_range_display, style_display, utilisation_pct, source, disclaimer } = data;

  return (
    <div>
      {/* Summary cards */}
      <div className="bb-summary">
        <div className="bb-summary__card bento-card">
          <p className="stat-label">Your Budget</p>
          <p className="bb-summary__value" style={{ color: 'var(--primary)' }}>
            {budget_range_display || '—'}
          </p>
        </div>
        <div className="bb-summary__card bento-card">
          <p className="stat-label">Estimated Min</p>
          <p className="bb-summary__value" style={{ color: '#059669' }}>{formatINR(total_min)}</p>
        </div>
        <div className="bb-summary__card bento-card">
          <p className="stat-label">Estimated Max</p>
          <p className="bb-summary__value" style={{ color: '#DC2626' }}>{formatINR(total_max)}</p>
        </div>
        {utilisation_pct != null && (
          <div className="bb-summary__card bento-card">
            <p className="stat-label">Budget Utilisation</p>
            <p className="bb-summary__value" style={{ color: utilisation_pct > 100 ? '#DC2626' : 'var(--text-primary)' }}>
              {utilisation_pct}%
            </p>
            {utilisation_pct > 100 && (
              <p className="text-xs text-muted" style={{ color: '#DC2626', marginTop: 4 }}>Exceeds budget</p>
            )}
          </div>
        )}
      </div>

      {/* Category breakdown */}
      <div className="bb-categories">
        {items.map((item, i) => {
          const icon = CATEGORY_ICONS[item.category] || '📦';
          return (
            <div key={i} className="bb-item bento-card">
              <div className="bb-item__header">
                <div className="bb-item__icon-wrap">
                  <span className="bb-item__icon">{icon}</span>
                </div>
                <div className="bb-item__info">
                  <p className="bb-item__category">{item.category}</p>
                  <p className="text-xs text-muted">{item.recommendation}</p>
                </div>
                <div className="bb-item__costs">
                  <p className="bb-item__range">
                    {formatINR(item.min_cost)} – {formatINR(item.max_cost)}
                  </p>
                </div>
              </div>
              <ProgressBar min={item.min_cost} max={item.max_cost} budgetMax={budget_max || total_max} />
              {item.explanation && (
                <p className="text-xs text-muted" style={{ marginTop: 'var(--space-2)' }}>
                  {item.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Total row */}
      {items.length > 0 && (
        <div className="bb-total bento-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <div>
              <p className="font-bold" style={{ fontSize: '1rem' }}>Estimated Total</p>
              <p className="text-xs text-muted">{source}</p>
            </div>
            <div style={{ textAlign: 'right' }}>
              <p className="bb-summary__value">{formatINR(total_min)} – {formatINR(total_max)}</p>
            </div>
          </div>
        </div>
      )}

      {/* Disclaimer */}
      <p className="text-xs text-muted" style={{ marginTop: 'var(--space-3)', lineHeight: 1.6 }}>
        ⚠️ {disclaimer}
      </p>
    </div>
  );
}

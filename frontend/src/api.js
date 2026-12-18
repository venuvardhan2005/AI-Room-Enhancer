import { resolveApiBase } from './apiBase.js';

/**
 * API helper — talks to Django REST Framework backend.
 * Production always uses same-origin /api routes through Vercel rewrites.
 * A Vite development override remains available for local workflows.
 */

const API_BASE = resolveApiBase(import.meta.env.DEV, import.meta.env.VITE_API_BASE_URL);

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

function getCookie(name) {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? match[2] : null;
}

async function request(url, options = {}) {
  const csrfToken = getCookie('csrftoken');
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (csrfToken) {
    headers['X-CSRFToken'] = csrfToken;
  }

  let res;
  try {
    res = await fetch(apiUrl(url), { credentials: 'include', ...options, headers });
  } catch (networkErr) {
    const message = import.meta.env.DEV
      ? 'Cannot connect to server. Make sure Django is running on port 8000.'
      : 'Cannot connect to server. Please check your internet connection and try again.';
    const error = new Error(message);
    error.status = 0;
    throw error;
  }

  if (res.status === 204) return null;

  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.detail || data?.error || 'Request failed');
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

async function pollUploadStatus(uploadPk, timeoutMs = 180000, intervalMs = 2000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const statusData = await request(`/api/redesign/upload/${uploadPk}/status/`);
    if (statusData?.status === 'completed') {
      return statusData;
    }
    if (statusData?.status === 'failed') {
      throw new Error(statusData.error || 'AI design generation failed. Please try again.');
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }
  throw new Error('AI design generation is taking longer than expected. Please check your dashboard shortly.');
}

/* ── Auth ── */
export const api = {
  getUser:   () => request('/api/auth/user/'),
  login:     (username, password) =>
    request('/api/auth/login/', { method: 'POST', body: JSON.stringify({ username, password }) }),
  register:  (username, email, password, password2) =>
    request('/api/auth/register/', { method: 'POST', body: JSON.stringify({ username, email, password, password2 }) }),
  logout:    () => request('/api/auth/logout/', { method: 'POST' }),

  /* ── Dashboard ── */
  getDashboard: () => request('/api/dashboard/'),

  /* ── Redesign (supports both 201 sync and 202 async + polling) ── */
  uploadRoom: async (formData) => {
    const res = await request('/api/redesign/upload/', { method: 'POST', body: formData });
    if (res && res.status === 'processing' && res.upload_pk && !res.id) {
      return pollUploadStatus(res.upload_pk);
    }
    return res;
  },
  getResult:       (pk) => request(`/api/redesign/result/${pk}/`),
  submitFeedback:  (pk, comment, rating) =>
    request(`/api/redesign/result/${pk}/feedback/`, { method: 'POST', body: JSON.stringify({ comment, rating }) }),

  /* ── Feature 1 & 2 — Design Variations ── */
  getVariations: (uploadPk) => request(`/api/redesign/upload/${uploadPk}/variations/`),

  /* ── Feature 3 — Budget Breakdown ── */
  getBudgetBreakdown: (uploadPk) => request(`/api/redesign/upload/${uploadPk}/budget-breakdown/`),

  /* ── Feature 4 — Saved Designs ── */
  getSavedDesigns:    () => request('/api/saved-designs/'),
  saveDesign:         (generatedDesignId) =>
    request('/api/saved-designs/', { method: 'POST', body: JSON.stringify({ generated_design_id: generatedDesignId }) }),
  removeSavedDesign:  (savedPk) =>
    request(`/api/saved-designs/${savedPk}/`, { method: 'DELETE' }),

  /* ── Feature 5 — Furniture Recommendations ── */
  getFurnitureRecommendations: (uploadPk) => request(`/api/redesign/upload/${uploadPk}/furniture/`),
};

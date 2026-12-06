const DEFAULT_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');

export function getApiBaseUrl() {
  return DEFAULT_BASE;
}

export function resolveApiUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${DEFAULT_BASE}${path}`;
}

export class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}) {
  const url = resolveApiUrl(path);
  const res = await fetch(url, options);
  const contentType = res.headers.get('content-type') || '';

  if (!res.ok) {
    let payload = null;
    let message = `Request failed (${res.status})`;
    if (contentType.includes('application/json')) {
      payload = await res.json().catch(() => null);
      if (payload?.detail) {
        if (typeof payload.detail === 'string') {
          message = payload.detail;
        } else if (payload.detail.message) {
          message = payload.detail.message;
        }
      }
    } else {
      const txt = await res.text().catch(() => '');
      if (txt) message = txt;
    }
    throw new ApiError(message, res.status, payload);
  }

  if (contentType.includes('application/json')) {
    return res.json();
  }
  return res;
}

export const api = {
  health: () => request('/health'),
  getPresets: () => request('/api/v1/presets'),
  getStats: () => request('/api/v1/stats'),
  listJobs: (limit = 30) => request(`/api/v1/jobs?limit=${limit}`),
  getJob: (jobId) => request(`/api/v1/jobs/${jobId}`),
  deleteJob: (jobId) => request(`/api/v1/jobs/${jobId}`, { method: 'DELETE' }),
  cleanupTemp: () => request('/api/v1/cleanup', { method: 'POST' }),

  uploadImages: (files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => {
      formData.append('files', file);
    });
    return request('/api/v1/images/upload', {
      method: 'POST',
      body: formData,
    });
  },

  resizeImage: (payload) =>
    request('/api/v1/images/resize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  compressImage: (payload) =>
    request('/api/v1/images/compress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  convertImage: (payload) =>
    request('/api/v1/images/convert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  batchProcess: (payload) =>
    request('/api/v1/images/batch-process', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),
};

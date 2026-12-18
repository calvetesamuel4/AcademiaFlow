/**
 * Cliente de la API REST. Toda la información persiste en MySQL a través
 * del backend; el navegador solo envía la cookie httpOnly de sesión.
 */
const BASE = import.meta.env.VITE_API_URL || '/api';

export class ApiError extends Error {
  constructor(status, data) {
    super((data && data.message) || `Error ${status}`);
    this.status = status;
    this.data = data;
  }
}

async function request(method, path, body, { form = false } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: form || body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: form ? body : body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, { message: 'No hay conexión con el servidor. Verifique que el backend esté en ejecución.' });
  }
  const type = res.headers.get('content-type') || '';
  const data = type.includes('application/json') ? await res.json() : await res.text();
  if (!res.ok) {
    if (res.status === 401 && !path.startsWith('/auth/')) {
      window.dispatchEvent(new CustomEvent('auth:expired'));
    }
    throw new ApiError(res.status, typeof data === 'string' ? { message: data } : data);
  }
  return data;
}

/** Construye una query string ignorando valores vacíos. */
export function qs(params = {}) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries).toString()}` : '';
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
  put: (path, body) => request('PUT', path, body ?? {}),
  patch: (path, body) => request('PATCH', path, body ?? {}),
  del: (path) => request('DELETE', path),
  upload: (path, formData, method = 'POST') => request(method, path, formData, { form: true }),
  /** Descarga binaria (PDF) respetando la sesión. */
  async blob(path) {
    const res = await fetch(BASE + path, { credentials: 'include' });
    if (!res.ok) {
      let data = null;
      try { data = await res.json(); } catch { /* sin cuerpo JSON */ }
      throw new ApiError(res.status, data || { message: `Error ${res.status}` });
    }
    return res.blob();
  },
};

export const errorMessage = (err) => err?.data?.message || err?.message || 'Ocurrió un error inesperado.';

// Single place that talks to the backend: base URL, JWT header and error handling.
export const API_URL = (process.env.REACT_APP_API_URL || 'http://localhost:5000').replace(/\/+$/, '');

const KEY = 'session';

export function getSession() {
    try {
        return JSON.parse(localStorage.getItem(KEY)) || null;
    } catch {
        return null;
    }
}
export function setSession(session) {
    localStorage.setItem(KEY, JSON.stringify(session));
    window.dispatchEvent(new Event('session-changed'));
}
export function clearSession() {
    localStorage.removeItem(KEY);
    window.dispatchEvent(new Event('session-changed'));
}

/**
 * api('/api/flights/search', { query: {...} })
 * api('/api/bookings', { method: 'POST', body: {...} })
 * Sends the JWT when logged in. Throws Error(message) on any non-2xx response.
 */
export async function api(path, { method = 'GET', body, query } = {}) {
    const qs = query ? `?${new URLSearchParams(Object.entries(query).filter(([, v]) => v !== undefined && v !== '')).toString()}` : '';
    const session = getSession();
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (session?.token) headers.Authorization = `Bearer ${session.token}`;

    let response;
    try {
        response = await fetch(`${API_URL}${path}${qs}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    } catch {
        throw new Error('Cannot reach the server. Please check your connection and try again.');
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 401 && session) clearSession(); // expired or invalid token
        throw new Error(data.error || `Request failed (${response.status})`);
    }
    return data;
}

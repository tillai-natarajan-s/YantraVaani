import { useEffect, useRef } from 'react';

export const session = {
  get() { try { return JSON.parse(localStorage.getItem('yv_session')) || null; } catch { return null; } },
  set(s) { try { localStorage.setItem('yv_session', JSON.stringify(s)); } catch { /* private mode */ } },
  clear() { try { localStorage.removeItem('yv_session'); } catch { /* ignore */ } },
};

export async function api(path, { method = 'GET', body, form } = {}) {
  const s = session.get();
  const headers = {};
  if (s?.token) headers['x-token'] = s.token;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, { method, headers, body: form || (body ? JSON.stringify(body) : undefined) });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && s) { session.clear(); window.location.href = '/'; }
  if (!res.ok && data.status !== 'error') throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export function audioUrl(file) {
  const s = session.get();
  return `/api/audio/${file}?token=${s?.token || ''}`;
}

// Live updates over WebSocket with auto-reconnect.
export function useLive(onMessage) {
  const cb = useRef(onMessage);
  cb.current = onMessage;
  useEffect(() => {
    let ws; let closed = false; let timer;
    const connect = () => {
      ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
      ws.onmessage = (e) => { try { const m = JSON.parse(e.data); cb.current(m.type, m.payload); } catch { /* ignore */ } };
      ws.onclose = () => { if (!closed) timer = setTimeout(connect, 2000); };
    };
    connect();
    return () => { closed = true; clearTimeout(timer); ws && ws.close(); };
  }, []);
}

export function timeAgo(sqlTime) {
  const d = new Date(sqlTime.replace(' ', 'T') + 'Z');
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

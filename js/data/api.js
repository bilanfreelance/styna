// Єдина точка доступу до даних: демо або Supabase, залежно від config.js
import { IS_DEMO } from '../config.js';
import { demo } from './demo-backend.js';
import { useEffect, useState, useRef } from '../lib/html.js';

let backend = demo;
export async function initBackend() {
  // Демо-посилання клієнта (#/c/demo-…) завжди відкриваються в демо
  const demoLink = /^#\/(c|p|lead)\/demo-/.test(location.hash);
  if (!IS_DEMO && !demoLink) {
    const { supa } = await import('./supabase-backend.js');
    await supa.init();
    backend = supa;
  }
  return backend;
}
export const api = new Proxy({}, { get: (_, k) => backend[k] });

// Шина змін: після запису всі екрани перечитують дані
const subs = new Set();
export const bus = { emit() { subs.forEach((f) => f()); }, on(f) { subs.add(f); return () => subs.delete(f); } };
// Коли людина повертається в застосунок, дані перечитуються: клієнт міг погодити зміну, бригада додати фото
let lastHidden = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) lastHidden = Date.now(); else if (Date.now() - lastHidden > 15000) bus.emit(); });

// Виклик запису з повідомленням про помилку й оновленням екранів
export async function mutate(fn, toastOk) {
  try { const r = await fn(); bus.emit(); if (toastOk) toast(toastOk); return r; }
  catch (e) { console.error(e); toast(e.message || 'Не вдалося зберегти'); throw e; }
}

export function useData(loader, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    const run = () => Promise.resolve().then(loader).then((data) => alive.current && set({ data, error: null, loading: false })).catch((error) => { console.error(error); alive.current && set((s) => ({ data: s.data, error, loading: false })); });
    run();
    const off = bus.on(run);
    return () => { alive.current = false; off(); };
  }, deps);
  return state;
}

// URL медіа (демо: blob з IndexedDB; Supabase: підписане посилання)
const mediaCache = new Map();
export function useMediaUrl(m) {
  const [url, setUrl] = useState(m?.url || mediaCache.get(m?.id) || null);
  useEffect(() => {
    if (!m) { setUrl(null); return; }
    if (m.url) { setUrl(m.url); return; }
    if (mediaCache.has(m.id)) { setUrl(mediaCache.get(m.id)); return; }
    let ok = true;
    backend.resolveMedia(m).then((u) => { if (u) mediaCache.set(m.id, u); ok && setUrl(u); }).catch(() => {});
    return () => { ok = false; };
  }, [m?.id, m?.url]);
  return url;
}

// Тости
const tsubs = new Set();
export function toast(text) { tsubs.forEach((f) => f(text)); }
export function onToast(f) { tsubs.add(f); return () => tsubs.delete(f); }

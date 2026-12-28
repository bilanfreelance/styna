// Будівельні магазини поруч з обʼєктами: безкоштовні дані OpenStreetMap через Overpass API.
// Результат кешуємо в браузері на 7 днів, щоб не питати сервер щоразу.
const KINDS = { doityourself: 'Будівельний магазин', hardware: 'Господарський магазин', trade: 'Будівельна база', paint: 'Фарби', tiles: 'Плитка', flooring: 'Підлога', bathroom_furnishing: 'Сантехніка', plumbing: 'Сантехніка', electrical: 'Електротовари', lighting: 'Освітлення' };
const CAT = { doityourself: 'build', hardware: 'build', trade: 'build', paint: 'finish', tiles: 'finish', flooring: 'finish', bathroom_furnishing: 'plumbing', plumbing: 'plumbing', electrical: 'electric', lighting: 'electric' };
export const STORE_FILTERS = [{ id: 'all', label: 'Усі' }, { id: 'build', label: 'Будматеріали' }, { id: 'plumbing', label: 'Сантехніка' }, { id: 'electric', label: 'Електрика' }, { id: 'finish', label: 'Плитка, підлога, фарби' }];
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const DAY = 86400000;

export async function nearbyStores(points) {
  const pts = points.filter((p) => p.lat && p.lng);
  if (!pts.length) return [];
  const r = (v) => Math.round(v * 50) / 50; // ~2 км кроки, щоб кеш спрацьовував
  let S = Math.min(...pts.map((p) => p.lat)) - 0.02, N = Math.max(...pts.map((p) => p.lat)) + 0.02;
  let W = Math.min(...pts.map((p) => p.lng)) - 0.03, E = Math.max(...pts.map((p) => p.lng)) + 0.03;
  // Не більше ~40×40 км, щоб запит лишався легким
  if (N - S > 0.4) { const c = (N + S) / 2; S = c - 0.2; N = c + 0.2; }
  if (E - W > 0.6) { const c = (E + W) / 2; W = c - 0.3; E = c + 0.3; }
  const key = `styna:stores2:${r(S)},${r(W)},${r(N)},${r(E)}`;
  try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.at < 7 * DAY) return c.list; } catch {}
  const q = `[out:json][timeout:20];nwr["shop"~"^(${Object.keys(KINDS).join('|')})$"](${S},${W},${N},${E});out center 150;`;
  let data = null;
  for (const url of ENDPOINTS) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
    try { const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal }); if (res.ok) { data = await res.json(); break; } } catch {} finally { clearTimeout(t); }
  }
  if (!data) throw new Error('Не вдалося завантажити магазини. Спробуйте пізніше.');
  const list = (data.elements || []).map((e) => {
    const lat = e.lat ?? e.center?.lat, lng = e.lon ?? e.center?.lon, t = e.tags || {};
    if (!lat || !lng) return null;
    return { id: `shop:${e.type}${e.id}`, lat, lng, name: t.name || t.brand || KINDS[t.shop] || 'Магазин', kind: KINDS[t.shop] || 'Магазин', cat: CAT[t.shop] || 'build', hours: t.opening_hours || '', phone: t.phone || t['contact:phone'] || '', street: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', ') };
  }).filter(Boolean);
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), list })); } catch {}
  return list;
}

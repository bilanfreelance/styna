// Маршрут на день: порядок обʼєктів і час у дорозі.
// Порядок рахуємо самі (найближчий наступний), дорогу й час беремо з безкоштовного OSRM.
// Якщо OSRM недоступний, рахуємо по прямій з запасом на дороги.
const R = 6371;
export function km(a, b) {
  const dLat = ((b.lat - a.lat) * Math.PI) / 180, dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export function orderStops(stops, start = null) {
  const left = stops.filter((s) => s.lat && s.lng);
  if (left.length < 2) return left;
  let cur = start;
  if (!cur) {
    // Починаємо з краю: з точки, найдальшої від центру, тоді маршрут не петляє
    const c = { lat: left.reduce((a, s) => a + s.lat, 0) / left.length, lng: left.reduce((a, s) => a + s.lng, 0) / left.length };
    cur = left.reduce((f, s) => (km(s, c) > km(f, c) ? s : f), left[0]);
  }
  const out = [];
  let pool = [...left];
  if (!start) { out.push(cur); pool = pool.filter((s) => s !== cur); }
  while (pool.length) {
    const next = pool.reduce((n, s) => (km(cur, s) < km(cur, n) ? s : n), pool[0]);
    out.push(next); pool = pool.filter((s) => s !== next); cur = next;
  }
  return out;
}

export async function buildRoute(points) {
  const coords = points.map((p) => `${p.lng},${p.lat}`).join(';');
  try {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 12000);
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson`, { signal: ctl.signal });
    clearTimeout(t);
    const j = await res.json();
    if (j.code !== 'Ok') throw new Error(j.code);
    const r = j.routes[0];
    return { exact: true, coords: r.geometry.coordinates, legs: r.legs.map((l) => ({ min: Math.round(l.duration / 60), km: l.distance / 1000 })) };
  } catch {
    const legs = [];
    for (let i = 1; i < points.length; i++) { const d = km(points[i - 1], points[i]) * 1.35; legs.push({ min: Math.round((d / 30) * 60) + 2, km: d }); }
    return { exact: false, coords: points.map((p) => [p.lng, p.lat]), legs };
  }
}

export function googleRoute(points) {
  if (!points.length) return '';
  const f = (p) => `${p.lat},${p.lng}`;
  const dest = points[points.length - 1];
  const via = points.slice(0, -1);
  return `https://www.google.com/maps/dir/?api=1&destination=${f(dest)}${via.length ? `&waypoints=${encodeURIComponent(via.map(f).join('|'))}` : ''}&travelmode=driving`;
}

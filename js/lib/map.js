// Стилізована мапа: MapLibre + безкоштовні векторні тайли OpenFreeMap (без ключа, дозволено комерційно).
// Якщо мапа не завантажилась (немає мережі чи WebGL), показуємо схему з мітками.

let libPromise;
export function loadMapLib() {
  if (!libPromise) {
    libPromise = (async () => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = new URL('../../vendor/maplibre/maplibre-gl.css', import.meta.url).href;
      document.head.appendChild(css);
      const mod = await import('../../vendor/maplibre/maplibre-gl.mjs');
      return mod.default || mod;
    })();
  }
  return libPromise;
}

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}

const NAME = ['coalesce', ['get', 'name:uk'], ['get', 'name']];

// Темний стиль у палітрі застосунку
export function darkStyle() {
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: { omt: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': '#121314' } },
      { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#151918' } },
      { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['grass', 'wood', 'farmland']]], paint: { 'fill-color': '#141716', 'fill-opacity': 0.7 } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#1C2530' } },
      { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#1C2530', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 16, 6] } },
      { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 13, paint: { 'fill-color': '#18191B', 'fill-outline-color': '#1E1F22' } },
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': '#222428', 'line-width': 1.2, 'line-dasharray': [3, 3] } },
      { id: 'road-minor', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['minor', 'service', 'track', 'path']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#202225', 'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.6, 16, 5] } },
      { id: 'road-major', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['primary', 'secondary', 'tertiary', 'trunk', 'motorway']]], layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#2C2E32', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 1.2, 16, 10] } },
      { id: 'road-name', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 13, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 10 }, paint: { 'text-color': '#8A8D92', 'text-halo-color': '#121314', 'text-halo-width': 1.4 } },
      { id: 'water-name', type: 'symbol', source: 'omt', 'source-layer': 'waterway', minzoom: 12, layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 10 }, paint: { 'text-color': '#5D7186' } },
      { id: 'place', type: 'symbol', source: 'omt', 'source-layer': 'place', filter: ['in', ['get', 'class'], ['literal', ['city', 'town', 'suburb', 'neighbourhood', 'village']]], layout: { 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': ['match', ['get', 'class'], 'city', 13, 'town', 12, 10], 'text-transform': 'uppercase', 'text-letter-spacing': 0.12 }, paint: { 'text-color': '#8A8D92', 'text-halo-color': '#121314', 'text-halo-width': 1.2 } },
    ],
  };
}

export function boundsOf(points) {
  const pts = points.filter((p) => p.lat && p.lng);
  if (!pts.length) return null;
  let [w, s, e, n] = [pts[0].lng, pts[0].lat, pts[0].lng, pts[0].lat];
  for (const p of pts) { w = Math.min(w, p.lng); e = Math.max(e, p.lng); s = Math.min(s, p.lat); n = Math.max(n, p.lat); }
  return [[w, s], [e, n]];
}

export const DEFAULT_CENTER = [25.3254, 50.7472]; // Луцьк

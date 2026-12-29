// Компонент мапи з мітками. MapLibre, а без мережі чи WebGL — схема з тими ж мітками.
import { html, useEffect, useRef, useState } from '../lib/html.js';
import { loadMapLib, darkStyle, webglOK, boundsOf, DEFAULT_CENTER } from '../lib/map.js';

const SHOP_ICON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9 5 4h14l2 5M4 9h16v11H4zM9 20v-6h6v6"/></svg>';
function pinEl(p, onSelect) {
  const el = document.createElement('button');
  el.className = 'map-pin';
  el.setAttribute('aria-label', p.aria || p.label || 'Обʼєкт');
  el.addEventListener('click', (e) => { e.stopPropagation(); onSelect?.(p.id); });
  paintPin(el, p);
  return el;
}
function paintPin(el, p) {
  const size = p.selected ? 30 : 22;
  el.innerHTML = '';
  if (p.selected) {
    const ping = document.createElement('span'); ping.className = 'ping'; ping.style.background = p.color; el.appendChild(ping);
    const lab = document.createElement('span'); lab.className = 'label'; lab.textContent = p.label; el.appendChild(lab);
  }
  const core = document.createElement('span'); core.className = 'core';
  if (p.shop) { core.classList.add('shop'); core.innerHTML = SHOP_ICON; el.appendChild(core); return; }
  if (p.icon) { core.classList.add('obj'); Object.assign(core.style, { background: p.color, width: (p.selected ? 40 : 32) + 'px', height: (p.selected ? 40 : 32) + 'px' }); core.innerHTML = p.icon + (p.mark ? `<b class="num">${p.mark}</b>` : ''); el.appendChild(core); return; }
  Object.assign(core.style, { width: size + 'px', height: size + 'px', background: p.hollow ? '#121314' : p.color, border: p.hollow ? `3px solid ${p.color}` : '0', boxShadow: p.ring ? `0 0 0 3px #121314, 0 0 0 5px ${p.ring}` : '0 0 0 3px #121314' });
  core.textContent = p.mark || '';
  el.appendChild(core);
}

export function MapView({ points = [], onSelect, onPick, height = 520, picking = false, fitKey = '', center, focus, route }) {
  const box = useRef(null);
  const map = useRef(null);
  const markers = useRef(new Map());
  const [mode, setMode] = useState(webglOK() ? 'loading' : 'schema');

  useEffect(() => {
    if (mode !== 'loading') return;
    let dead = false, timer;
    (async () => {
      try {
        const ml = await loadMapLib();
        if (dead) return;
        const b = boundsOf(points);
        const m = new ml.Map({ container: box.current, style: darkStyle(), center: center || (b ? [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2] : DEFAULT_CENTER), zoom: 12, attributionControl: false, dragRotate: false, pitchWithRotate: false });
        m.touchZoomRotate.disableRotation();
        map.current = m;
        // Мапа підлаштовується, коли змінюється розмір блоку (поворот телефону, ширина вікна)
        if (window.ResizeObserver) { const ro = new ResizeObserver(() => map.current?.resize()); ro.observe(box.current); m.once('remove', () => ro.disconnect()); }
        timer = setTimeout(() => { if (!m.loaded()) { m.remove(); map.current = null; !dead && setMode('schema'); } }, 9000);
        m.on('load', () => { clearTimeout(timer); if (dead) return; setMode('map'); m.resize(); if (b && points.length > 1) m.fitBounds(b, { padding: { top: 60, bottom: window.innerWidth >= 1100 ? 60 : 260, left: 40, right: 40 }, maxZoom: 15, duration: 0 }); });
        m.on('error', (e) => { window.__stynaMapError = String(e?.error?.message || e?.message || 'error'); if (!m.loaded() && /Failed to fetch|NetworkError|style/i.test(e?.error?.message || '')) { clearTimeout(timer); m.remove(); map.current = null; !dead && setMode('schema'); } });
      } catch (e) { console.warn('Мапа недоступна', e); window.__stynaMapError = String(e?.message || e); !dead && setMode('schema'); }
    })();
    return () => { dead = true; clearTimeout(timer); };
  }, []);

  useEffect(() => () => { map.current?.remove(); }, []);

  // Мітки на справжній мапі
  useEffect(() => {
    const m = map.current; if (!m || mode !== 'map') return;
    loadMapLib().then((ml) => {
      const seen = new Set();
      for (const p of points) {
        if (!p.lat || !p.lng) continue;
        seen.add(p.id);
        let mk = markers.current.get(p.id);
        if (!mk) { mk = new ml.Marker({ element: pinEl(p, onSelect), anchor: 'center' }).setLngLat([p.lng, p.lat]).addTo(m); markers.current.set(p.id, mk); }
        else { mk.setLngLat([p.lng, p.lat]); paintPin(mk.getElement(), p); }
        mk.getElement().style.zIndex = p.selected ? 5 : 1;
      }
      for (const [id, mk] of markers.current) if (!seen.has(id)) { mk.remove(); markers.current.delete(id); }
    });
  }, [mode, points]);

  useEffect(() => {
    const m = map.current; if (!m || mode !== 'map' || !fitKey) return;
    const b = boundsOf(points);
    if (b) points.length > 1 ? m.fitBounds(b, { padding: { top: 60, bottom: window.innerWidth >= 1100 ? 60 : 260, left: 40, right: 40 }, maxZoom: 15 }) : m.flyTo({ center: [points[0].lng, points[0].lat], zoom: 15 });
  }, [fitKey]);

  // Лінія маршруту на день
  useEffect(() => {
    const m = map.current; if (!m || mode !== 'map') return;
    const data = { type: 'Feature', geometry: { type: 'LineString', coordinates: route?.coords || [] } };
    const src = m.getSource('route');
    if (src) src.setData(data);
    else if (route?.coords?.length) {
      m.addSource('route', { type: 'geojson', data });
      m.addLayer({ id: 'route-casing', type: 'line', source: 'route', paint: { 'line-color': '#000', 'line-width': 8, 'line-opacity': 0.6 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
      m.addLayer({ id: 'route', type: 'line', source: 'route', paint: { 'line-color': '#FFC83D', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
    }
    if (route?.coords?.length > 1) {
      const xs = route.coords.map((c) => c[0]), ys = route.coords.map((c) => c[1]);
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: { top: 60, bottom: window.innerWidth >= 1100 ? 60 : 260, left: 40, right: 40 }, maxZoom: 15 });
    }
  }, [mode, route?.key]);

  // Перелетіти до точки (пошук на мапі, знайдена адреса)
  useEffect(() => {
    const m = map.current; if (!m || mode !== 'map' || !focus?.lat) return;
    m.easeTo({ center: [focus.lng, focus.lat], zoom: Math.max(m.getZoom(), focus.zoom || 15), padding: { top: 0, bottom: focus.bottom ?? 0, left: 0, right: 0 } });
  }, [mode, focus?.key]);

  // Вибір точки (для нового обʼєкта)
  useEffect(() => {
    const m = map.current; if (!m || mode !== 'map' || !onPick) return;
    const h = (e) => onPick(e.lngLat.lat, e.lngLat.lng);
    m.on('click', h); m.getCanvas().style.cursor = picking ? 'crosshair' : '';
    return () => m.off('click', h);
  }, [mode, onPick, picking]);

  return html`<div class="map-wrap" style=${`height:${typeof height === 'number' ? height + 'px' : height}`}>
    <div ref=${box} class="map-canvas" style=${mode === 'schema' ? 'display:none' : ''}></div>
    ${mode === 'schema' && html`<${Schema} points=${points} onSelect=${onSelect} onPick=${onPick} center=${center} route=${route} />`}
    <span class="map-attr">${mode === 'map' ? html`<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>` : mode === 'schema' ? html`<span title=${webglOK() ? 'Мапа не завантажилась, показано схему розташування' : 'Цей браузер не показує мапу, показано схему розташування'}>схема</span>` : 'завантажую мапу…'}</span>
  </div>`;
}

// Запасна схема: мітки розставлені пропорційно координатам
function Schema({ points, onSelect, onPick, center, route }) {
  const pts = points.filter((p) => p.lat && p.lng);
  const b = boundsOf(pts.length ? pts : [{ lat: (center || DEFAULT_CENTER)[1], lng: (center || DEFAULT_CENTER)[0] }]);
  const padLng = Math.max(0.01, (b[1][0] - b[0][0]) * 0.18), padLat = Math.max(0.008, (b[1][1] - b[0][1]) * 0.25);
  const W = b[0][0] - padLng, E = b[1][0] + padLng, S = b[0][1] - padLat * 1.6, N = b[1][1] + padLat;
  const pos = (p) => ({ x: ((p.lng - W) / (E - W)) * 100, y: ((N - p.lat) / (N - S)) * 100 });
  const click = (e) => {
    if (!onPick) return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    onPick(N - y * (N - S), W + x * (E - W));
  };
  return html`<div style="position:absolute;inset:0" onClick=${click}>
    <svg aria-hidden="true" viewBox="0 0 350 610" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%">
      <g fill="#18191B"><rect x="18" y="14" width="64" height="40" rx="6"/><rect x="96" y="20" width="56" height="58" rx="6"/><rect x="200" y="10" width="40" height="70" rx="6"/><rect x="14" y="200" width="74" height="70" rx="6"/><rect x="132" y="150" width="70" height="44" rx="6"/><rect x="196" y="196" width="44" height="40" rx="6"/><rect x="70" y="232" width="50" height="40" rx="6"/><rect x="190" y="268" width="60" height="38" rx="6"/><rect x="292" y="140" width="50" height="80" rx="6"/><rect x="16" y="300" width="60" height="34" rx="6"/><rect x="118" y="292" width="40" height="30" rx="6"/><rect x="292" y="250" width="46" height="40" rx="6"/><rect x="40" y="380" width="80" height="50" rx="6"/><rect x="210" y="360" width="60" height="70" rx="6"/></g>
      <path d="M262 -10 C240 60 300 120 282 190 S222 300 262 380 S338 470 306 620" fill="none" stroke="#1C2530" stroke-width="22" stroke-linecap="round"/>
      <g fill="none" stroke="#202225" stroke-width="3" stroke-linecap="round"><path d="M-10 92 L360 70"/><path d="M-10 250 L250 236"/><path d="M100 -10 L130 460"/><path d="M226 -10 L240 460"/><path d="M-10 286 L360 300"/><path d="M40 -10 L60 460"/></g>
      <g fill="none" stroke="#2C2E32" stroke-width="7" stroke-linecap="round"><path d="M-10 175 L360 128"/><path d="M168 -10 L176 460"/><path d="M-10 336 C100 316 220 340 360 304"/></g>
    </svg>
    ${route?.coords?.length > 1 && html`<svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"><polyline points=${route.coords.map((c) => { const q = pos({ lat: c[1], lng: c[0] }); return `${q.x},${q.y}`; }).join(' ')} fill="none" stroke="#FFC83D" stroke-width="4" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" /></svg>`}
    ${pts.map((p) => { const q = pos(p); const size = p.selected ? 30 : 22; return html`<button class="map-pin" key=${p.id} aria-label=${p.aria || p.label} onClick=${(e) => { e.stopPropagation(); onSelect?.(p.id); }} style=${`position:absolute;left:${q.x}%;top:${q.y}%;margin:-22px 0 0 -22px;z-index:${p.selected ? 5 : 1}`}>
      ${p.selected && html`<span class="ping" style=${`background:${p.color}`}></span><span class="label">${p.label}</span>`}
      ${p.shop ? html`<span class="core shop" dangerouslySetInnerHTML=${{ __html: SHOP_ICON }}></span>` : p.icon ? html`<span class="core obj" style=${`background:${p.color};width:${p.selected ? 40 : 32}px;height:${p.selected ? 40 : 32}px`} dangerouslySetInnerHTML=${{ __html: p.icon + (p.mark ? `<b class="num">${p.mark}</b>` : '') }}></span>` : html`<span class="core" style=${`width:${size}px;height:${size}px;background:${p.hollow ? '#121314' : p.color};border:${p.hollow ? `3px solid ${p.color}` : 0};box-shadow:${p.ring ? `0 0 0 3px #121314,0 0 0 5px ${p.ring}` : '0 0 0 3px #121314'}`}>${p.mark || ''}</span>`}
    </button>`; })}
  </div>`;
}

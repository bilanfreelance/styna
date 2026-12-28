// Спільні компоненти інтерфейсу
import { html, useState, useEffect, useRef } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { navigate, back } from '../lib/router.js';
import { useMediaUrl, onToast } from '../data/api.js';
import { initials } from '../lib/format.js';
import { statusChip, OBJECT_STATUS } from '../data/domain.js';
import { compressImage } from '../lib/images.js';

export function Top({ title, sub, backTo, right, onBack }) {
  return html`<div class="top">
    ${backTo !== undefined || onBack
      ? html`<button class="icon-btn" aria-label="Назад" onClick=${() => (onBack ? onBack() : back(backTo || '/'))}><${Icon} name="back" size=${18} stroke=${2} /></button>`
      : html`<span class="spacer44"></span>`}
    <div class="top-center"><span class="top-title">${title}</span>${sub && html`<span class="top-sub">${sub}</span>`}</div>
    ${right || html`<span class="spacer44"></span>`}
  </div>`;
}

export function Lines({ w = 350, h = 220, variant = 'diag', opacity = 0.22 }) {
  let paths = [];
  if (variant === 'wave') for (let i = 0; i < 7; i++) { const y = 40 + i * 22; paths.push(`M-10 ${y} C80 ${y - 30} 150 ${y + 30} 230 ${y} S330 ${y - 30} ${w + 20} ${y - 10}`); }
  else for (let i = 0; i < 12; i++) { const x = w * 0.66 - i * 30; paths.push(`M${x} -10 C${x + 70} ${40 + i * 18} ${w + 10} ${60 + i * 22} ${w + 10} ${140 + i * 40}`); }
  return html`<svg class="lines" aria-hidden="true" viewBox=${`0 0 ${w} ${h}`} preserveAspectRatio="none"><g fill="none" stroke="#FFC83D" stroke-width="1.1" opacity=${opacity}>${paths.map((d) => html`<path d=${d} />`)}</g></svg>`;
}

export function StatusChip({ status }) {
  const c = statusChip(status);
  return html`<span class="status" style=${`background:${c.bg};color:${c.fg}`}>${OBJECT_STATUS[status]?.label || status}</span>`;
}

export const Bar = ({ pct, color }) => html`<div class="bar"><i style=${`width:${Math.max(0, Math.min(100, pct))}%;${color ? `background:${color}` : ''}`}></i></div>`;

export function Ring({ pct, size = 112, stroke = 10, track = 'rgba(255,255,255,.14)', color = '#FFC83D', children, label }) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(100, pct)) / 100);
  return html`<div class="ring-wrap" style=${`width:${size}px;height:${size}px`}>
    <svg role="img" aria-label=${label || `${Math.round(pct)}%`} width=${size} height=${size} viewBox=${`0 0 ${size} ${size}`}>
      <circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${track} stroke-width=${stroke} />
      <circle class="ring-anim" style=${`--c:${c}`} cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${stroke} stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${off} />
    </svg>
    <div class="in">${children}</div>
  </div>`;
}

export function Avatar({ name, sm, grey, href, onClick }) {
  const cls = `avatar${sm ? ' sm' : ''}${grey ? ' grey' : ''}`;
  if (href) return html`<a class=${cls} href=${href} aria-label=${name}>${initials(name)}</a>`;
  if (onClick) return html`<button class=${cls} onClick=${onClick} aria-label=${name}>${initials(name)}</button>`;
  return html`<span class=${cls} aria-hidden="true">${initials(name)}</span>`;
}

export function Chips({ items, value, onChange, sm, wrap, solid }) {
  return html`<div class=${`chips${wrap ? ' wrap' : ''}`} role="tablist">
    ${items.map((it) => html`<button role="tab" aria-selected=${value === it.id} class=${`chip${sm ? ' sm' : ''}${solid ? ' solid' : ''}${value === it.id ? ' on' : ''}`} onClick=${() => onChange(it.id)}>${it.label}${it.n != null && html` <span class="n">${it.n}</span>`}</button>`)}
  </div>`;
}

export function Sheet({ open, onClose, title, children, light, right }) {
  useEffect(() => {
    if (!open) return;
    const k = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open]);
  if (!open) return null;
  return html`<div class="sheet-back" onClick=${(e) => e.target === e.currentTarget && onClose?.()}>
    <div class=${`sheet${light ? ' light' : ''}`} role="dialog" aria-modal="true" aria-label=${title}>
      <div class="sheet-grip"></div>
      <div class="sheet-head"><h2 class="h-card">${title}</h2>${right || html`<button class="icon-btn" aria-label="Закрити" onClick=${onClose}><${Icon} name="x" size=${18} /></button>`}</div>
      ${children}
    </div>
  </div>`;
}

export function ToastHost() {
  const [t, setT] = useState(null);
  useEffect(() => onToast((text) => { setT({ text, k: Date.now() }); }), []);
  useEffect(() => { if (!t) return; const h = setTimeout(() => setT(null), 3200); return () => clearTimeout(h); }, [t]);
  return t ? html`<div class="toast" role="status" key=${t.k}>${t.text}</div>` : null;
}

export function Media({ m, alt = '', style = '', onClick, children, badge, cls = 'thumb' }) {
  const url = useMediaUrl(m);
  const isAudio = (m?.mime || '').startsWith('audio');
  const inner = isAudio
    ? html`<${MiniWave} />`
    : url ? html`<img src=${url} alt=${alt} loading="lazy" draggable="false" />` : html`<span style="display:block;width:100%;height:100%;background:#2F3237"></span>`;
  const body = html`${inner}${badge && html`<span class="badge">${badge}</span>`}${children}`;
  if (onClick) return html`<button class=${cls} style=${style} onClick=${onClick} aria-label=${alt || 'Відкрити фото'}>${body}</button>`;
  return html`<div class=${cls} style=${style}>${body}</div>`;
}

function MiniWave() {
  const hs = [12, 28, 40, 20, 48, 24, 36, 16, 8];
  return html`<svg viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" fill="#2F3237" /><g fill="#FFC83D">${hs.map((h, i) => html`<rect x=${14 + i * 8} y=${48 - h / 2} width="4" height=${h} rx="2" />`)}</g></svg>`;
}

export function Viewer({ items, index = 0, onClose, captions = [] }) {
  const [i, setI] = useState(index);
  useEffect(() => {
    const k = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') setI((x) => Math.min(items.length - 1, x + 1)); if (e.key === 'ArrowLeft') setI((x) => Math.max(0, x - 1)); };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, []);
  const m = items[i];
  const url = useMediaUrl(m);
  return html`<div class="viewer" role="dialog" aria-modal="true" aria-label="Перегляд фото">
    <div class="top" style="padding:16px 20px"><span class="meta">${i + 1} з ${items.length}</span><button class="icon-btn" aria-label="Закрити" onClick=${onClose}><${Icon} name="x" size=${18} /></button></div>
    <div class="viewer-img">${(m?.mime || '').startsWith('audio') ? html`<audio controls src=${url} />` : url && html`<img src=${url} alt=${captions[i] || 'Фото'} />`}</div>
    ${captions[i] && html`<p class="txt" style="padding:0 20px 12px;text-align:center;color:#E4E5E7">${captions[i]}</p>`}
    <div class="row-btns" style="padding:0 20px 28px;justify-content:center">
      <button class="btn btn-ghost sm" disabled=${i === 0} onClick=${() => setI(i - 1)}>Попереднє</button>
      <button class="btn btn-ghost sm" disabled=${i === items.length - 1} onClick=${() => setI(i + 1)}>Наступне</button>
    </div>
  </div>`;
}

// Голосове: справжній запис грає через <audio>; демо-запис показує хвилю з тривалістю
export function Voice({ m, duration = 0, who }) {
  const url = useMediaUrl(m);
  const ref = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [p, setP] = useState(0);
  const bars = useRef(Array.from({ length: 24 }, (_, i) => 4 + Math.round(Math.abs(Math.sin(i * 1.7) * 20)) + (i % 3) * 2)).current;
  const toggle = () => {
    const a = ref.current;
    if (!a || !url) { setPlaying(!playing); return; }
    if (a.paused) { a.play(); setPlaying(true); } else { a.pause(); setPlaying(false); }
  };
  useEffect(() => {
    if (!playing || url) return;
    const t = setInterval(() => setP((x) => { if (x >= 1) { setPlaying(false); return 0; } return x + 1 / Math.max(4, duration); }), 1000);
    return () => clearInterval(t);
  }, [playing, url]);
  const len = duration ? `${Math.floor(duration / 60)}:${String(Math.round(duration % 60)).padStart(2, '0')}` : '';
  return html`<div class="center-row" style="height:40px">
    <button class="icon-btn" style="width:40px;height:40px;background:#fff;color:#000" aria-label=${playing ? 'Пауза' : 'Прослухати голосове'} onClick=${toggle}><${Icon} name=${playing ? 'pause' : 'play'} size=${14} /></button>
    <div class="wave" aria-hidden="true">${bars.map((h, i) => html`<i class=${i / bars.length < p ? 'on' : ''} style=${`height:${h}px`}></i>`)}</div>
    <span class="meta" style="flex-shrink:0">${[who, len].filter(Boolean).join(' · ')}</span>
    ${url && html`<audio ref=${ref} src=${url} preload="none" onTimeUpdate=${(e) => setP(e.target.currentTime / (e.target.duration || duration || 1))} onEnded=${() => { setPlaying(false); setP(0); }} />`}
  </div>`;
}

// Кнопка вибору фото: стискає і повертає [{blob, mime, width, height, preview}]
export function PhotoPick({ onPick, multiple = true, capture = false, children, cls = 'btn btn-dark sm', label = 'Додати фото', accept = 'image/*' }) {
  const ref = useRef(null);
  const onChange = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    const out = [];
    for (const f of files) {
      const c = await compressImage(f);
      out.push({ blob: c.blob, mime: c.blob.type || f.type, width: c.width, height: c.height, preview: URL.createObjectURL(c.blob), name: f.name });
    }
    if (out.length) onPick(out);
  };
  return html`<button type="button" class=${cls} onClick=${() => ref.current?.click()} aria-label=${typeof children === 'string' ? undefined : label}>${children || html`<${Icon} name="camera" size=${16} /> ${label}`}</button>
    <input ref=${ref} type="file" accept=${accept} multiple=${multiple} capture=${capture ? 'environment' : undefined} onChange=${onChange} hidden />`;
}

// Запис голосу через мікрофон
export function VoiceRecorder({ onDone }) {
  const [state, setState] = useState('idle');
  const [sec, setSec] = useState(0);
  const rec = useRef(null);
  const chunks = useRef([]);
  useEffect(() => { if (state !== 'rec') return; const t = setInterval(() => setSec((s) => { if (s >= 179) { stop(); return s; } return s + 1; }), 1000); return () => clearInterval(t); }, [state]);
  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      chunks.current = [];
      r.ondataavailable = (e) => e.data.size && chunks.current.push(e.data);
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); const blob = new Blob(chunks.current, { type: r.mimeType || 'audio/webm' }); onDone({ blob, mime: blob.type, duration: sec }); setState('idle'); setSec(0); };
      rec.current = r; r.start(); setState('rec');
    } catch { setState('denied'); }
  };
  const stop = () => rec.current?.state === 'recording' && rec.current.stop();
  if (state === 'denied') return html`<span class="help">Немає доступу до мікрофона. Дозвольте його в налаштуваннях браузера.</span>`;
  return state === 'rec'
    ? html`<button type="button" class="btn btn-alert sm" onClick=${stop}><${Icon} name="stop" size=${14} /> Зупинити · ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}</button>`
    : html`<button type="button" class="btn btn-dark sm" onClick=${start}><${Icon} name="mic" size=${16} /> Записати голосове</button>`;
}

export const Field = ({ label, children, help }) => html`<label class="field"><span>${label}</span>${children}${help && html`<span class="help">${help}</span>`}</label>`;
export const Empty = ({ children }) => html`<div class="empty">${children}</div>`;
export const Loading = () => html`<div class="screen"><div class="empty" style="border:0">Завантажую…</div></div>`;
export function ErrorBox({ error }) { return html`<div class="screen"><div class="empty">${error?.message || 'Щось пішло не так'}<div class="mt16"><button class="btn btn-ghost sm" onClick=${() => navigate('/', { replace: true })}>На головну</button></div></div></div>`; }

export function Toggle({ checked, onChange, label, help }) {
  return html`<label class="toggle"><input type="checkbox" checked=${checked} onChange=${(e) => onChange(e.target.checked)} /><span class="grow"><span class="strong" style="font-size:14px">${label}</span>${help && html`<span class="help" style="display:block;margin-top:2px">${help}</span>`}</span></label>`;
}

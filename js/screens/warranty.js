// Гарантія і матеріали (макет 8): скільки лишилось, виклик майстра, матеріали з партіями
import { html, useState } from '../lib/html.js';
import { Icon } from '../lib/icons.js';
import { api, useData, mutate } from '../data/api.js';
import { warrantyLeft, WARRANTY_REASONS, WARRANTY_STATUS } from '../data/domain.js';
import { Top, Lines, Ring, Field, PhotoPick, Loading } from '../ui/kit.js';
import { dateNum, dateLong, monthYear, nWord, when, isoDay } from '../lib/format.js';

export function WarrantyPage({ token }) {
  const { data: b, error, loading } = useData(() => api.clientBundle(token), [token]);
  const [reason, setReason] = useState('tap');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  if (loading && !b) return html`<${Loading} />`;
  if (!b) return html`<div class="screen no-nav"><div class="empty mt32">${error?.message || 'Посилання недійсне.'}</div></div>`;
  const o = b.object;
  const wl = warrantyLeft(o);
  const open = b.warranty.filter((w) => w.status !== 'done');
  const r = WARRANTY_REASONS.find((x) => x.id === reason);
  const next = b.reminders.find((x) => x.due_on >= isoDay());
  const send = async () => {
    setBusy(true);
    try { await mutate(() => api.clientWarranty(token, { reason, description: text.trim() || r.label, file }), 'Заявку надіслано'); setText(''); setFile(null); } finally { setBusy(false); }
  };

  return html`<div class="screen no-nav">
    <${Top} title="Гарантія і матеріали" sub=${[o.title, o.apartment].filter(Boolean).join(', ')} backTo=${`/p/${token}`} />

    <div class="hero mt12" style="height:180px">
      <${Lines} w=${350} h=${180} variant="wave" opacity=${0.18} />
      ${wl ? html`
        <div style="position:absolute;left:20px;top:20px"><${Ring} pct=${(wl.months / wl.total) * 100} size=${96} stroke=${9} label=${`До кінця гарантії ${wl.months} місяців з ${wl.total}`}><span style="font-size:28px;font-weight:800;letter-spacing:-.05em;line-height:1">${wl.months}</span><span style="font-size:11px;color:var(--text2)">міс. лишилось</span><//></div>
        <div class="stack g4" style="position:absolute;left:132px;right:20px;top:26px"><span class="meta" style="color:var(--text2)">Гарантія на роботи</span><span style="font-size:20px;font-weight:800;letter-spacing:-.03em">до ${dateNum(wl.end)}</span><span class="meta" style="color:var(--text3);line-height:1.4">${o.warranty_scope}</span></div>`
        : html`<div class="hero-in"><span class="meta" style="color:var(--text2)">Гарантія почне діяти після здачі робіт</span><span style="font-size:20px;font-weight:800;margin-top:8px">${o.warranty_months || 24} міс. від дати приймання</span></div>`}
      ${next && html`<div class="glass-pill center-row" style="position:absolute;left:10px;right:10px;bottom:10px;height:40px;padding:0 14px;font-size:12px;color:var(--text3);gap:8px"><${Icon} name="clock" size=${14} /> ${monthYear(next.due_on)}: ${next.text}</div>`}
    </div>

    <div class="card mt8">
      <h2 class="h-card">Викликати майстра</h2>
      ${open.length > 0 && html`<div class="stack mt12">${open.map((w) => html`<div class="center-row" key=${w.id}>
        <span class="icon-btn yellow" style="width:40px;height:40px;font-weight:800">✓</span>
        <div class="grow stack" style="gap:2px"><span class="strong" style="font-size:14px">Заявка №${w.number}: ${(WARRANTY_REASONS.find((x) => x.id === w.reason)?.low) || 'проблема'}</span>
          <span class="meta" style="line-height:1.4">${w.status === 'scheduled' ? `Майстер прийде ${dateLong(w.scheduled_for)}.` : `Надіслано ${when(w.created_at)}. ${b.foreman ? `${b.foreman.full_name} отримав заявку й напише вам, щоб домовитись про час.` : 'Компанія звʼяжеться з вами.'}`}</span></div>
        ${w.status === 'new' && html`<button class="btn btn-ghost xs" onClick=${() => mutate(() => api.clientCancelWarranty(token, w.id), 'Заявку скасовано')}>Скасувати</button>`}
      </div>`)}</div>`}
      <div class="meta mt12">${open.length ? 'Ще одна проблема?' : `Що сталося?${wl && wl.months > 0 ? ' Безкоштовно за гарантією' : ''}`}</div>
      <div class="chips wrap mt8">${WARRANTY_REASONS.map((x) => html`<button class=${`chip sm${x.id === reason ? ' on' : ''}`} onClick=${() => setReason(x.id)}>${x.label}</button>`)}</div>
      <div class="mt12"><${Field} label="Опишіть коротко (необовʼязково)"><textarea class="textarea" style="min-height:72px" value=${text} onInput=${(e) => setText(e.target.value)} placeholder="Де саме й відколи"></textarea><//></div>
      <div class="center-row mt8">${file && html`<img src=${file.preview} alt="Фото проблеми" style="width:48px;height:48px;border-radius:12px;object-fit:cover" />`}<${PhotoPick} multiple=${false} label=${file ? 'Інше фото' : 'Додати фото проблеми'} cls="btn btn-ghost sm" onPick=${(fs) => setFile(fs[0])} /></div>
      <button class="btn btn-yellow block mt12" onClick=${send} disabled=${busy}>${busy ? 'Надсилаю…' : `Надіслати заявку: ${r.low}`}</button>
    </div>

    <div class="card mt8">
      <div class="between"><h2 class="h-card">Матеріали</h2><span class="meta">${nWord(b.materials.length, ['позиція', 'позиції', 'позицій'])}</span></div>
      <div class="divider-list mt8">${b.materials.map((m) => html`<div class="stack" style="padding:10px 0;gap:3px"><span class="strong" style="font-size:14px">${m.name}</span><span class="meta" style="line-height:1.4">${[m.where_used, m.batch, m.spare].filter(Boolean).join(' · ')}</span></div>`)}</div>
      ${b.materials.length === 0 && html`<p class="help mt8">Компанія ще не додала матеріали.</p>`}
    </div>

    ${b.reminders.length > 0 && html`<div class="card mt8"><h2 class="h-card">Сервісні нагадування</h2><div class="divider-list mt8">${b.reminders.map((x) => html`<div class="between" style="padding:10px 0"><span class="txt">${x.text}</span><span class="meta">${monthYear(x.due_on)}</span></div>`)}</div></div>`}

    <p class="meta mt24" style="text-align:center">«${b.company.name}»${b.company.phone ? ` · ${b.company.phone}` : ''}</p>
  </div>`;
}
